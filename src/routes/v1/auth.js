import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { ah, badRequest, HttpError } from "../../lib/errors.js";
import { parse, s } from "../../lib/validate.js";
import { limiter } from "../../middleware/rateLimit.js";
import { requireSession } from "../../middleware/auth.js";
import { findReferrer } from "../../services/affiliates.js";
import { avatarUrl } from "../../services/avatars.js";
import { sendOtp, verifyOtp } from "../../services/emailVerification.js";
import { changePassword, checkLogin, hashPassword, requestPasswordReset, resetPassword } from "../../services/passwords.js";
import { clearRefreshCookie, openSession, rotateSession } from "../../services/sessions.js";
import { currentSubscription, quotaOf } from "../../services/subscriptions.js";

const r = Router();
const ok = { data: { ok: true } };

const registerSchema = z
  .object({ name: s.name, email: s.email, password: s.password, ref: s.code.or(z.literal("")).optional() })
  .refine((b) => b.password.toLowerCase() !== b.email, { message: "Password tidak boleh sama dengan email.", path: ["password"] });
const passwordSchema = z
  .object({ current_password: s.passwordInput, new_password: s.password })
  .refine((b) => b.new_password !== b.current_password, { message: "Password baru harus berbeda dari password lama.", path: ["new_password"] });
const resetSchema = z.object({ token: z.string().trim().regex(/^[a-f0-9]{64}$/, "Link reset tidak valid."), password: s.password });
const emailSchema = z.object({ email: s.email });

export async function account(user) {
  const sub = await currentSubscription(user.id);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    avatar_url: avatarUrl(user),
    email_verified_at: user.emailVerifiedAt,
    plan: { slug: sub.plan.slug, current_period_end: sub.periodEnd },
    quota: await quotaOf(sub),
  };
}

r.post(
  "/auth/register",
  limiter(10, 15),
  ah(async (req, res) => {
    const { name, email, password, ref } = parse(registerSchema, req.body);
    if (await prisma.user.findUnique({ where: { email } })) throw new HttpError(409, "Email sudah terdaftar. Silakan masuk.");
    const referrer = await findReferrer(ref);
    const user = await prisma.user.create({
      data: { name, email, password: await hashPassword(password), referredById: referrer?.id },
    });
    // Akun tetap dibuat walau email gagal terkirim; kode bisa diminta lagi.
    await sendOtp(user);
    res.status(201).json({ data: { id: user.id, email } });
  }),
);

r.post(
  "/auth/verify-email",
  limiter(20, 15),
  ah(async (req, res) => {
    // Email hanya berisi kode, jadi tautan ?token= tidak pernah diterbitkan.
    if (req.body?.token) throw badRequest("Tautan tidak valid atau sudah kedaluwarsa.");
    const { email, otp } = parse(emailSchema.extend({ otp: s.otp }), req.body);
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw badRequest("Kode sudah kedaluwarsa. Minta kode baru.", { code: "OTP_EXPIRED" });
    await verifyOtp(user, otp);
    res.json({ data: { email } });
  }),
);

r.post(
  "/auth/resend-verification",
  limiter(10, 15),
  ah(async (req, res) => {
    const { email } = parse(emailSchema, req.body);
    const user = await prisma.user.findUnique({ where: { email } });
    if (user && !user.emailVerifiedAt && !(await sendOtp(user))) {
      throw new HttpError(502, "Email gagal dikirim. Coba lagi sebentar lagi.", { code: "EMAIL_FAILED" });
    }
    res.json(ok);
  }),
);

r.post(
  "/auth/login",
  limiter(5),
  ah(async (req, res) => {
    const user = await checkLogin(parse(z.object({ email: s.email, password: s.passwordInput }), req.body));
    if (user.status === "inactive") {
      throw new HttpError(403, "Email belum diverifikasi. Masukkan kode yang dikirim ke emailmu.", { code: "EMAIL_NOT_VERIFIED" });
    }
    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const data = await account(user);
    res.json({ data: { ...(await openSession(req, res, user.id)), user: data } });
  }),
);

r.post("/auth/refresh", limiter(60), ah(async (req, res) => res.json({ data: await rotateSession(req, res) })));

r.post(
  "/auth/forgot-password",
  limiter(5, 15),
  ah(async (req, res) => {
    await requestPasswordReset(parse(emailSchema, req.body).email);
    res.json(ok); // selalu sama supaya tidak membocorkan email mana yang terdaftar
  }),
);

r.post(
  "/auth/reset-password",
  limiter(10, 15),
  ah(async (req, res) => {
    await resetPassword(parse(resetSchema, req.body));
    res.json(ok);
  }),
);

const logout = (where) =>
  ah(async (req, res) => {
    await prisma.session.deleteMany({ where: where(req) }); // access token-nya ikut terhapus
    clearRefreshCookie(res);
    res.json(ok);
  });
r.post("/auth/logout", requireSession, logout((req) => ({ id: req.sessionId })));
r.post("/auth/logout-all", requireSession, logout((req) => ({ userId: req.user.id })));

r.get("/auth/me", requireSession, ah(async (req, res) => res.json({ data: await account(req.user) })));

r.patch(
  "/me",
  requireSession,
  ah(async (req, res) => {
    const { name } = parse(z.object({ name: s.name }), req.body);
    res.json({ data: await account(await prisma.user.update({ where: { id: req.user.id }, data: { name } })) });
  }),
);

r.patch(
  "/me/password",
  requireSession,
  limiter(10, 15),
  ah(async (req, res) => {
    const b = parse(passwordSchema, req.body);
    await changePassword(req, b.current_password, b.new_password);
    res.json(ok);
  }),
);

r.get(
  "/me/sessions",
  requireSession,
  ah(async (req, res) => {
    const rows = await prisma.session.findMany({
      where: { userId: req.user.id, expiresAt: { gt: new Date() } },
      orderBy: { lastUsedAt: "desc" },
    });
    res.json({
      data: rows.map((x) => ({
        id: x.id, user_agent: x.userAgent, ip: x.ip, created_at: x.createdAt,
        last_used_at: x.lastUsedAt, is_current: x.id === req.sessionId,
      })),
    });
  }),
);

export default r;

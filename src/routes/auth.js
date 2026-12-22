import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { ah, badRequest, HttpError } from "../lib/errors.js";
import { parse, s } from "../lib/validate.js";
import { issueToken } from "../lib/tokens.js";
import { publicUser } from "../lib/serialize.js";
import { randomToken, sha256 } from "../lib/crypto.js";
import { mails } from "../lib/mailer.js";
import { requireAuth } from "../middleware/auth.js";
import { limiter } from "../middleware/rateLimit.js";
import { sendOtp, verifyOtp, OTP_TTL_MINUTES, OTP_RESEND_SECONDS } from "../services/emailVerification.js";
import { config } from "../config.js";

const r = Router();

// Hash palsu supaya waktu respons login sama walau email tidak terdaftar (email tidak bisa ditebak).
const DUMMY_HASH = bcrypt.hashSync("dummy-password-123", 10);

const registerSchema = z
  .object({
    name: s.name,
    email: s.email,
    phone: s.phone.optional(),
    password: s.password,
    password_confirmation: z.string().optional(),
    ref: s.code.optional(),
  })
  .refine((b) => b.password_confirmation === undefined || b.password_confirmation === b.password, {
    message: "Konfirmasi password tidak cocok.",
    path: ["password_confirmation"],
  })
  .refine((b) => b.password.toLowerCase() !== b.email, { message: "Password tidak boleh sama dengan email.", path: ["password"] });

const loginSchema = z.object({ email: s.email, password: s.passwordInput });

const profileSchema = z
  .object({ name: s.name.optional(), phone: s.phone.optional() })
  .refine((b) => b.name !== undefined || b.phone !== undefined, { message: "Tidak ada data yang diubah." });

const changePasswordSchema = z
  .object({
    current_password: s.passwordInput,
    new_password: s.password,
    new_password_confirmation: z.string({ required_error: "Konfirmasi password baru wajib diisi." }),
  })
  .refine((b) => b.new_password === b.new_password_confirmation, {
    message: "Konfirmasi password baru tidak cocok.",
    path: ["new_password_confirmation"],
  })
  .refine((b) => b.new_password !== b.current_password, {
    message: "Password baru harus berbeda dari password lama.",
    path: ["new_password"],
  });

const resetSchema = z
  .object({
    token: z.string().trim().regex(/^[a-f0-9]{64}$/, "Link reset tidak valid."),
    password: s.password,
    password_confirmation: z.string({ required_error: "Konfirmasi password wajib diisi." }),
  })
  .refine((b) => b.password === b.password_confirmation, { message: "Konfirmasi password tidak cocok.", path: ["password_confirmation"] });

// Respons login & register: { access_token, token_type, expires_at, user }
async function authResponse(user) {
  const { token, expiresAt } = await issueToken(user.id);
  return { access_token: token, token_type: "Bearer", expires_at: expiresAt, user: publicUser(user) };
}

const otpInfo = (sent) => ({ email_sent: sent, expires_in: OTP_TTL_MINUTES * 60, resend_after: sent ? OTP_RESEND_SECONDS : 0 });

r.post(
  "/register",
  limiter(10, 15),
  ah(async (req, res) => {
    const body = parse(registerSchema, req.body);
    if (await prisma.user.findUnique({ where: { email: body.email } })) {
      throw new HttpError(409, "Email sudah terdaftar. Silakan login.");
    }
    let affiliate = null;
    if (body.ref) {
      affiliate = await prisma.affiliate.findUnique({ where: { code: body.ref.toUpperCase() } });
      if (!affiliate) throw badRequest("Kode referral tidak ditemukan.", { errors: [{ field: "ref", message: "Kode referral tidak ditemukan." }] });
    }

    const user = await prisma.user.create({
      data: {
        name: body.name,
        email: body.email,
        phone: body.phone || null,
        password: await bcrypt.hash(body.password, 10),
        referredById: affiliate?.id ?? null,
      },
    });
    // Akun tetap dibuat walau email gagal terkirim; user bisa minta kode lagi lewat /email/resend-otp.
    const sent = await sendOtp(user);
    res.status(201).json({ ...(await authResponse(user)), verification: otpInfo(sent) });
  }),
);

r.post(
  "/email/verify-otp",
  requireAuth,
  limiter(20, 15),
  ah(async (req, res) => {
    const body = parse(z.object({ otp: s.otp }), req.body);
    if (req.user.emailVerifiedAt) return res.json({ message: "Email sudah terverifikasi.", user: publicUser(req.user) });
    const user = await verifyOtp(req.user, body.otp);
    mails.welcome(user);
    res.json({ message: "Email berhasil diverifikasi.", user: publicUser(user) });
  }),
);

r.post(
  "/email/resend-otp",
  requireAuth,
  limiter(10, 15),
  ah(async (req, res) => {
    if (req.user.emailVerifiedAt) throw new HttpError(409, "Email sudah terverifikasi.", { code: "ALREADY_VERIFIED" });
    if (!(await sendOtp(req.user))) throw new HttpError(502, "Email gagal dikirim. Coba lagi sebentar lagi.", { code: "EMAIL_FAILED" });
    res.json({ message: "Kode verifikasi baru sudah dikirim ke email kamu.", verification: otpInfo(true) });
  }),
);

r.post(
  "/login",
  limiter(5),
  ah(async (req, res) => {
    const body = parse(loginSchema, req.body);
    const user = await prisma.user.findUnique({ where: { email: body.email } });
    const ok = await bcrypt.compare(body.password, user?.password ?? DUMMY_HASH);
    if (!user || !ok) throw new HttpError(401, "Email atau password salah.");
    if (user.status === "suspended") throw new HttpError(403, "Akun kamu dinonaktifkan. Hubungi admin.");
    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    res.json(await authResponse(user));
  }),
);

r.post(
  "/logout",
  requireAuth,
  ah(async (req, res) => {
    await prisma.accessToken.deleteMany({ where: { id: req.tokenId } });
    res.json({ message: "Berhasil logout." });
  }),
);

r.get("/user-profile", requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

r.patch(
  "/user-profile",
  requireAuth,
  ah(async (req, res) => {
    const b = parse(profileSchema, req.body);
    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: { name: b.name, phone: b.phone === undefined ? undefined : b.phone || null },
    });
    res.json({ message: "Profil diperbarui.", user: publicUser(user) });
  }),
);

r.post(
  "/change-password",
  requireAuth,
  limiter(10, 15),
  ah(async (req, res) => {
    const body = parse(changePasswordSchema, req.body);
    if (!(await bcrypt.compare(body.current_password, req.user.password))) {
      throw badRequest("Password lama salah.", { errors: [{ field: "current_password", message: "Password lama salah." }] });
    }
    await prisma.$transaction([
      prisma.user.update({ where: { id: req.user.id }, data: { password: await bcrypt.hash(body.new_password, 10) } }),
      // Keluarkan semua perangkat lain, sesi saat ini tetap.
      prisma.accessToken.deleteMany({ where: { userId: req.user.id, NOT: { id: req.tokenId } } }),
    ]);
    res.json({ message: "Password berhasil diperbarui." });
  }),
);

r.post(
  "/forgot-password",
  limiter(5, 15),
  ah(async (req, res) => {
    const body = parse(z.object({ email: s.email }), req.body);
    const user = await prisma.user.findUnique({ where: { email: body.email } });
    if (user && user.status !== "suspended") {
      const token = randomToken(32);
      await prisma.$transaction([
        // Hanya link terbaru yang berlaku.
        prisma.passwordReset.deleteMany({ where: { userId: user.id, usedAt: null } }),
        prisma.passwordReset.create({
          data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
        }),
      ]);
      const link = `${config.frontendUrl}/reset-password?token=${token}`;
      mails.resetPassword(user, link);
    }
    // Jawaban selalu sama supaya tidak membocorkan email mana yang terdaftar.
    res.json({ message: "Kalau email terdaftar, link reset password sudah dikirim." });
  }),
);

r.post(
  "/reset-password",
  limiter(10, 15),
  ah(async (req, res) => {
    const body = parse(resetSchema, req.body);
    const reset = await prisma.passwordReset.findUnique({ where: { tokenHash: sha256(body.token) } });
    if (!reset || reset.usedAt || reset.expiresAt < new Date()) throw badRequest("Link reset tidak valid atau sudah kedaluwarsa.");

    await prisma.$transaction([
      // Link reset dikirim ke email, jadi sekaligus membuktikan kepemilikan email.
      prisma.user.updateMany({ where: { id: reset.userId, emailVerifiedAt: null }, data: { emailVerifiedAt: new Date() } }),
      prisma.user.update({ where: { id: reset.userId }, data: { password: await bcrypt.hash(body.password, 10) } }),
      prisma.passwordReset.update({ where: { id: reset.id }, data: { usedAt: new Date() } }),
      prisma.accessToken.deleteMany({ where: { userId: reset.userId } }),
    ]);
    res.json({ message: "Password berhasil direset. Silakan login." });
  }),
);

export default r;

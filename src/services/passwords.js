import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma.js";
import { badRequest, HttpError } from "../lib/errors.js";
import { randomToken, sha256 } from "../lib/crypto.js";
import { checkMail, mailEnabled, mails } from "../lib/mailer.js";
import { config } from "../config.js";
import { confirmEmail } from "./emailVerification.js";

// Hash palsu supaya waktu respons login sama walau email tidak terdaftar (email tidak bisa ditebak).
const DUMMY_HASH = bcrypt.hashSync("dummy-password-123", 10);

export const hashPassword = (password) => bcrypt.hash(password, 10);

export async function checkLogin({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email } });
  const ok = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
  if (!user || !ok) throw new HttpError(401, "Email atau password salah.");
  if (user.status === "suspended") throw new HttpError(403, "Akun kamu dinonaktifkan. Hubungi admin.");
  return user;
}

// Email dicek dengan cara yang sama untuk semua alamat, terdaftar atau tidak, supaya error-nya
// tidak membocorkan email mana yang punya akun.
export async function requestPasswordReset(email) {
  if (mailEnabled && !(await checkMail())) {
    throw new HttpError(502, "Email sedang tidak bisa dikirim. Coba lagi sebentar lagi.", { code: "EMAIL_FAILED" });
  }
  await sendResetLink(email);
  // Tanpa SMTP (development) tautannya tetap bisa dibaca di console server.
  if (!mailEnabled) throw new HttpError(503, "Tautan tidak terkirim karena layanan email belum diatur di server.", { code: "EMAIL_NOT_CONFIGURED" });
}

async function sendResetLink(email) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.status === "suspended") return;
  const token = randomToken(32);
  await prisma.$transaction([
    // Hanya link terbaru yang berlaku.
    prisma.passwordReset.deleteMany({ where: { userId: user.id, usedAt: null } }),
    prisma.passwordReset.create({
      data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
    }),
  ]);
  // Tidak ditunggu, supaya lama responsnya tidak membedakan email terdaftar.
  mails.resetPassword(user, `${config.frontendUrl}/reset-password?token=${token}`);
}

export async function resetPassword({ token, password }) {
  const reset = await prisma.passwordReset.findUnique({ where: { tokenHash: sha256(token) } });
  if (!reset || reset.usedAt || reset.expiresAt < new Date()) throw badRequest("Link reset tidak valid atau sudah kedaluwarsa.");
  await prisma.$transaction([
    // Link reset dikirim ke email, jadi sekaligus membuktikan kepemilikan email.
    ...confirmEmail(reset.userId),
    prisma.user.update({ where: { id: reset.userId }, data: { password: await hashPassword(password) } }),
    prisma.passwordReset.update({ where: { id: reset.id }, data: { usedAt: new Date() } }),
    prisma.accessToken.deleteMany({ where: { userId: reset.userId } }),
    prisma.session.deleteMany({ where: { userId: reset.userId } }),
  ]);
}

// Keluarkan semua perangkat lain, sesi saat ini tetap.
export async function changePassword(req, currentPassword, newPassword) {
  const userId = req.user.id;
  if (!(await bcrypt.compare(currentPassword, req.user.password))) {
    throw badRequest("Password lama salah.", { errors: [{ field: "current_password", message: "Password lama salah." }] });
  }
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { password: await hashPassword(newPassword) } }),
    prisma.accessToken.deleteMany({ where: { userId, NOT: { id: req.tokenId } } }),
    prisma.session.deleteMany({ where: { userId, NOT: { id: req.sessionId ?? 0 } } }),
  ]);
}

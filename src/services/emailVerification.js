import { randomInt } from "node:crypto";
import { prisma } from "../lib/prisma.js";
import { sha256, safeEqual } from "../lib/crypto.js";
import { badRequest, HttpError } from "../lib/errors.js";
import { mailEnabled, mailError, mails } from "../lib/mailer.js";

const MINUTE = 60 * 1000;
export const OTP_TTL_MINUTES = 10;
export const OTP_RESEND_SECONDS = 60;
const MAX_ATTEMPTS = 5; // salah input per kode
const MAX_PER_HOUR = 5; // kode terkirim per akun per jam

const hashOtp = (userId, code) => sha256(`${userId}:${code}`);

// Membuat kode baru lalu mengirimnya. Kode lama otomatis tidak berlaku (hanya yang terbaru dicek).
// Mengembalikan hasil sendMail: { success, error, message }.
export async function sendOtp(user) {
  const now = Date.now();
  const recent = await prisma.emailVerification.findMany({
    where: { userId: user.id, createdAt: { gt: new Date(now - 60 * MINUTE) } },
    orderBy: { id: "desc" },
  });
  const tooSoon = (until) => {
    const retryAfter = Math.max(1, Math.ceil((until - now) / 1000));
    const wait = retryAfter > 60 ? `${Math.ceil(retryAfter / 60)} menit` : `${retryAfter} detik`;
    return new HttpError(429, `Tunggu ${wait} sebelum meminta kode baru.`, { code: "OTP_COOLDOWN", retry_after: retryAfter });
  };
  if (recent.length >= MAX_PER_HOUR) throw tooSoon(recent[MAX_PER_HOUR - 1].createdAt.getTime() + 60 * MINUTE);
  if (recent[0]) {
    const next = recent[0].createdAt.getTime() + OTP_RESEND_SECONDS * 1000;
    if (next > now) throw tooSoon(next);
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const row = await prisma.emailVerification.create({
    data: { userId: user.id, codeHash: hashOtp(user.id, code), expiresAt: new Date(now + OTP_TTL_MINUTES * MINUTE) },
  });
  const result = await mails.verifyEmail(user, code, OTP_TTL_MINUTES);
  // Gagal kirim: hapus kodenya supaya user bisa langsung minta lagi tanpa jeda.
  // Tanpa SMTP kodenya tetap berlaku karena bisa dibaca di console server.
  if (!result.success && mailEnabled) await prisma.emailVerification.deleteMany({ where: { id: row.id } });
  return result;
}

// Untuk kirim ulang: balas error kalau emailnya tidak terkirim.
export async function resendOtp(user) {
  const result = await sendOtp(user);
  if (!result.success) throw mailError(result);
  return result;
}

// Objek `verification` di respons daftar dan kirim ulang.
export const otpInfo = ({ success, error, message }) => ({
  email_sent: success,
  error,
  message,
  expires_in: OTP_TTL_MINUTES * 60,
  // Kode yang gagal dikirim langsung dihapus, jadi bisa diminta lagi tanpa jeda. Tanpa SMTP kodenya tetap ada.
  resend_after: success || !mailEnabled ? OTP_RESEND_SECONDS : 0,
});

// Email terbukti milik user: akun inactive menjadi active. Akun yang diblokir tetap diblokir.
export function confirmEmail(userId) {
  const now = new Date();
  return [
    prisma.user.updateMany({ where: { id: userId, emailVerifiedAt: null }, data: { emailVerifiedAt: now } }),
    prisma.user.updateMany({ where: { id: userId, status: "inactive" }, data: { status: "active", activatedAt: now } }),
    prisma.emailVerification.deleteMany({ where: { userId } }),
  ];
}

// Mencocokkan kode. Berhasil = akun aktif dan semua kode dihapus.
export async function verifyOtp(user, code) {
  const latest = await prisma.emailVerification.findFirst({ where: { userId: user.id }, orderBy: { id: "desc" } });
  if (!latest || latest.expiresAt < new Date()) {
    throw badRequest("Kode sudah kedaluwarsa. Minta kode baru.", { code: "OTP_EXPIRED" });
  }
  // Jatah percobaan dipotong dulu secara atomik, supaya request bersamaan tidak bisa melewati batas.
  const { count } = await prisma.emailVerification.updateMany({
    where: { id: latest.id, attempts: { lt: MAX_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (!count) throw new HttpError(429, "Terlalu banyak salah kode. Minta kode baru.", { code: "OTP_LOCKED" });
  if (!safeEqual(latest.codeHash, hashOtp(user.id, code))) {
    throw badRequest("Kode verifikasi salah.", { code: "OTP_INVALID", errors: [{ field: "otp", message: "Kode verifikasi salah." }] });
  }

  await prisma.$transaction(confirmEmail(user.id));
  return prisma.user.findUnique({ where: { id: user.id } });
}

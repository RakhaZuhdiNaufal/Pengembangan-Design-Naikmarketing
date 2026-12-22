import { prisma } from "../lib/prisma.js";
import { sha256 } from "../lib/crypto.js";
import { unauthorized, forbidden, HttpError, ah } from "../lib/errors.js";

// Header: Authorization: Bearer <token 64 karakter hex>
export const requireAuth = ah(async (req, _res, next) => {
  const m = (req.get("authorization") || "").match(/^Bearer\s+([a-f0-9]{64})$/i);
  if (!m) throw unauthorized();

  const token = await prisma.accessToken.findUnique({
    where: { tokenHash: sha256(m[1].toLowerCase()) },
    include: { user: true },
  });
  if (!token) throw unauthorized();
  if (token.expiresAt < new Date()) {
    await prisma.accessToken.deleteMany({ where: { id: token.id } });
    throw unauthorized("Sesi sudah berakhir. Silakan login lagi.");
  }
  if (token.user.status === "suspended") throw forbidden("Akun kamu dinonaktifkan. Hubungi admin.");

  // Catat pemakaian paling sering 1x per menit supaya tidak membebani DB.
  if (!token.lastUsedAt || Date.now() - token.lastUsedAt.getTime() > 60_000) {
    prisma.accessToken.update({ where: { id: token.id }, data: { lastUsedAt: new Date() } }).catch(() => {});
  }
  req.user = token.user;
  req.tokenId = token.id;
  req.sessionId = token.sessionId;
  next();
});

// /api/v1 hanya menerima token dari /api/v1/auth, yang mewajibkan email terverifikasi.
export const requireSession = (req, res, next) =>
  requireAuth(req, res, (err) => next(err ?? (req.sessionId ? undefined : unauthorized())));

// Studio hanya untuk akun yang sudah bayar (status active) atau admin.
export function requireActive(req, _res, next) {
  if (req.user.role === "admin" || req.user.status === "active") return next();
  next(new HttpError(402, "Akun belum aktif. Selesaikan pembayaran dulu.", { code: "PAYMENT_REQUIRED" }));
}

// Checkout hanya untuk email yang sudah diverifikasi. Akun yang sudah aktif (termasuk akun lama) tidak dihalangi.
export function requireVerified(req, _res, next) {
  const u = req.user;
  if (u.emailVerifiedAt || u.role === "admin" || u.status === "active") return next();
  next(new HttpError(403, "Email belum diverifikasi. Masukkan kode yang dikirim ke email kamu.", { code: "EMAIL_NOT_VERIFIED" }));
}

export function requireAdmin(req, _res, next) {
  if (req.user.role !== "admin") return next(forbidden("Khusus admin."));
  next();
}

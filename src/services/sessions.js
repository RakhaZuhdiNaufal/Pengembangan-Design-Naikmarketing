// Sesi /api/v1: access token 15 menit + refresh token di cookie httpOnly yang diganti setiap dipakai.
import { prisma } from "../lib/prisma.js";
import { randomToken, sha256 } from "../lib/crypto.js";
import { issueToken } from "../lib/tokens.js";
import { HttpError, unauthorized } from "../lib/errors.js";
import { config, isProd } from "../config.js";

const COOKIE = "dnm_refresh";
const COOKIE_OPTIONS = { httpOnly: true, secure: isProd, sameSite: "lax", path: "/api/v1/auth" };
const ACCESS_TTL_SECONDS = 15 * 60;
const SESSION_TTL_MS = config.tokenTtlDays * 24 * 60 * 60 * 1000;
// Refresh token lama masih diterima sebentar, untuk respons yang hilang di jalan.
const REUSE_GRACE_MS = 30_000;

export const clearRefreshCookie = (res) => res.clearCookie(COOKIE, COOKIE_OPTIONS);

async function respondWith(res, userId, sessionId, refresh) {
  const { token } = await issueToken(userId, { sessionId, ttlMs: ACCESS_TTL_SECONDS * 1000 });
  res.cookie(COOKIE, refresh, { ...COOKIE_OPTIONS, maxAge: SESSION_TTL_MS });
  return { access_token: token, expires_in: ACCESS_TTL_SECONDS };
}

export async function openSession(req, res, userId) {
  const now = new Date();
  await prisma.session.deleteMany({ where: { userId, expiresAt: { lt: now } } });
  const refresh = randomToken(32);
  const session = await prisma.session.create({
    data: {
      userId,
      refreshHash: sha256(refresh),
      userAgent: (req.get("user-agent") || "").slice(0, 255),
      ip: (req.ip || "").slice(0, 45),
      expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
    },
  });
  return respondWith(res, userId, session.id, refresh);
}

export async function rotateSession(req, res) {
  const expired = () => {
    clearRefreshCookie(res);
    return unauthorized("Sesi berakhir. Silakan masuk lagi.");
  };
  const cookie = (req.get("cookie") || "").match(/(?:^|;\s*)dnm_refresh=([a-f0-9]{64})(?:;|$)/)?.[1];
  if (!cookie) throw expired();
  const hash = sha256(cookie);

  // Diulang kalau request lain merotasi sesi yang sama di saat bersamaan.
  for (let attempt = 0; attempt < 3; attempt++) {
    const session = await prisma.session.findFirst({
      where: { OR: [{ refreshHash: hash }, { previousHash: hash }] },
      include: { user: true },
    });
    if (!session || session.expiresAt < new Date()) throw expired();
    if (session.refreshHash !== hash && Date.now() - session.lastUsedAt.getTime() > REUSE_GRACE_MS) {
      // Token yang sudah diganti dipakai lagi: kemungkinan dicuri, jadi sesinya ditutup.
      await prisma.session.deleteMany({ where: { id: session.id } });
      throw expired();
    }
    if (session.user.status === "suspended") throw new HttpError(403, "Akun kamu dinonaktifkan. Hubungi admin.");

    const refresh = randomToken(32);
    const now = new Date();
    const { count } = await prisma.session.updateMany({
      where: { id: session.id, refreshHash: session.refreshHash },
      data: {
        refreshHash: sha256(refresh),
        previousHash: hash,
        lastUsedAt: now,
        expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
      },
    });
    if (!count) continue;
    await prisma.accessToken.deleteMany({ where: { sessionId: session.id, expiresAt: { lt: now } } });
    return respondWith(res, session.userId, session.id, refresh);
  }
  throw new HttpError(503, "Server sedang sibuk. Coba lagi.");
}

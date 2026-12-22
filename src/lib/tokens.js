import { prisma } from "./prisma.js";
import { randomToken, sha256 } from "./crypto.js";
import { config } from "../config.js";

// Membuat token login baru. Token asli hanya dikirim sekali ke user, DB menyimpan hash-nya.
// `sessionId` hanya untuk token berumur pendek milik /api/v1.
export async function issueToken(userId, { sessionId = null, ttlMs = config.tokenTtlDays * 24 * 60 * 60 * 1000 } = {}) {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + ttlMs);
  await prisma.accessToken.create({ data: { userId, sessionId, tokenHash: sha256(token), expiresAt } });
  return { token, expiresAt };
}

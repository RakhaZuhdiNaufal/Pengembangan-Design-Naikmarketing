import { prisma } from "./prisma.js";
import { randomToken, sha256 } from "./crypto.js";
import { config } from "../config.js";

// Membuat token login baru. Token asli hanya dikirim sekali ke user, DB menyimpan hash-nya.
export async function issueToken(userId) {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + config.tokenTtlDays * 24 * 60 * 60 * 1000);
  await prisma.accessToken.create({ data: { userId, tokenHash: sha256(token), expiresAt } });
  return { token, expiresAt };
}

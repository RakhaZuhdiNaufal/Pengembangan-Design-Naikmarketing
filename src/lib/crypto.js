import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const sha256 = (s) => createHash("sha256").update(s).digest("hex");
export const sha512 = (s) => createHash("sha512").update(s).digest("hex");
export const randomToken = (bytes = 32) => randomBytes(bytes).toString("hex");

export function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}

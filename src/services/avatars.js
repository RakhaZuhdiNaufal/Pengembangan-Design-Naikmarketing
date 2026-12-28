// Foto profil disimpan sebagai file di UPLOAD_DIR/avatars; database hanya menyimpan nama filenya.
import { randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { config } from "../config.js";
import { prisma } from "../lib/prisma.js";
import { badRequest } from "../lib/errors.js";
import { lockUser } from "./subscriptions.js";

export const AVATAR_DIR = path.join(config.uploadDir, "avatars");
export const avatarUrl = (user) => (user.avatarFile ? `${config.appUrl.replace(/\/+$/, "")}/uploads/avatars/${user.avatarFile}` : null);

// Jenis file dibaca dari isinya, karena nama dan Content-Type dari browser bisa dipalsukan.
function imageExt(buf) {
  if (buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "jpg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP") return "webp";
  return null;
}

const remove = (file) =>
  unlink(path.join(AVATAR_DIR, file)).catch((e) => e.code !== "ENOENT" && console.warn("[avatar] gagal menghapus:", e.message));

export async function saveAvatar(userId, buf) {
  const ext = imageExt(buf);
  if (!ext) throw badRequest("Foto harus JPG, PNG, atau WebP.");
  // Nama baru setiap kali, supaya browser tidak menampilkan foto lama dari cache.
  const avatarFile = `${randomBytes(16).toString("hex")}.${ext}`;
  await mkdir(AVATAR_DIR, { recursive: true });
  try {
    await writeFile(path.join(AVATAR_DIR, avatarFile), buf);
    const [old, user] = await prisma.$transaction(async (tx) => {
      await lockUser(tx, userId);
      const before = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      return [before.avatarFile, await tx.user.update({ where: { id: userId }, data: { avatarFile } })];
    });
    if (old) await remove(old);
    return user;
  } catch (e) {
    await remove(avatarFile);
    throw e;
  }
}

// Foto profil disimpan sebagai file di UPLOAD_DIR/avatars; database hanya menyimpan nama filenya.
import path from "node:path";
import { config } from "../config.js";
import { prisma } from "../lib/prisma.js";
import { removeFile, saveImage } from "./files.js";
import { lockUser } from "./subscriptions.js";

export const AVATAR_DIR = path.join(config.uploadDir, "avatars");
export const avatarUrl = (user) => (user.avatarFile ? `${config.appUrl.replace(/\/+$/, "")}/uploads/avatars/${user.avatarFile}` : null);

export async function saveAvatar(userId, buf) {
  // Nama baru setiap kali, supaya browser tidak menampilkan foto lama dari cache.
  const { file: avatarFile } = await saveImage(AVATAR_DIR, buf);
  try {
    const [old, user] = await prisma.$transaction(async (tx) => {
      await lockUser(tx, userId);
      const before = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      return [before.avatarFile, await tx.user.update({ where: { id: userId }, data: { avatarFile } })];
    });
    if (old) await removeFile(AVATAR_DIR, old);
    return user;
  } catch (e) {
    await removeFile(AVATAR_DIR, avatarFile);
    throw e;
  }
}

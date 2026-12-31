// Live chat antara user dan admin.
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { notify } from "./notifications.js";

const MAX_INT = 2_147_483_647; // batas kolom INT
export const messageId = z.number().int().min(1).max(MAX_INT);

export const messageInput = z.object({
  body: z
    .string()
    // Emoji yang terpotong dan karakter kontrol dibuang; baris baru diseragamkan.
    .transform((v) => v.toWellFormed().replace(/\r\n?/g, "\n").replace(/[\0-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "").trim())
    .pipe(z.string().min(1).max(1000))
    .refine((v) => v === "" || /[^\s\p{Cc}\p{Cf}]/u.test(v), "Pesan wajib diisi."), // hanya berisi karakter tak terlihat
});

export const messagePaging = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(200),
  before: z.coerce.number().pipe(messageId).optional(),
});

// Pesan terbaru, diurutkan dari yang paling lama. Yang lebih lama lagi diambil dengan `before`.
export async function listMessages(userId, { limit, before }, include) {
  const rows = await prisma.supportMessage.findMany({
    where: { userId, ...(before ? { id: { lt: before } } : {}) },
    orderBy: { id: "desc" },
    take: limit + 1,
    include,
  });
  return { rows: rows.slice(0, limit).reverse(), meta: { limit, has_more: rows.length > limit } };
}

export const sendFromUser = (userId, body) => prisma.supportMessage.create({ data: { userId, sender: "user", body } });

const unreadReply = (userId) => ({ userId, type: "support", readAt: null });

// Balasan admin. Cukup satu notifikasi sampai user membuka chat, supaya tidak menumpuk.
export const sendFromAdmin = (adminId, userId, body, include) =>
  prisma.$transaction(async (tx) => {
    const row = await tx.supportMessage.create({ data: { userId, adminId, sender: "admin", body }, include });
    if (!(await tx.notification.findFirst({ where: unreadReply(userId) }))) {
      await notify(tx, userId, "support", "Balasan dari admin", "Admin membalas pesanmu di live chat.");
    }
    return row;
  });

export const clearReplyNotice = (userId) => prisma.notification.updateMany({ where: unreadReply(userId), data: { readAt: new Date() } });

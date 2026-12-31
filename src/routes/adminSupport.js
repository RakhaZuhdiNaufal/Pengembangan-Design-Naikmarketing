// Live chat dari sisi admin. Dipasang di admin.js, jadi sudah dijaga requireAdmin. :id = ID user.
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { ah, notFound } from "../lib/errors.js";
import { idParam, listQuery, parse } from "../lib/validate.js";
import { listMessages, messageId, messageInput, messagePaging, sendFromAdmin } from "../services/support.js";

const r = Router();
const person = { id: true, name: true, email: true };
const withAdmin = { admin: { select: { id: true, name: true } } };
const UNREAD = { sender: "user", readAt: null };

const adminMessage = (m) => ({ id: m.id, sender: m.sender, body: m.body, admin: m.admin, read_at: m.readAt, created_at: m.createdAt });

async function findUser(req) {
  const { id } = parse(idParam, req.params);
  const user = await prisma.user.findUnique({ where: { id }, select: person });
  if (!user) throw notFound("User tidak ditemukan.");
  return user;
}

// Satu baris per user, pesan terbaru lebih dulu.
r.get(
  "/admin/support/conversations",
  ah(async (req, res) => {
    const q = parse(listQuery(["unread"]), req.query);
    const user = {
      supportMessages: { some: q.status ? UNREAD : {} },
      ...(q.q ? { OR: [{ email: { contains: q.q } }, { name: { contains: q.q } }] } : {}),
    };
    const [total, unread, groups] = await Promise.all([
      prisma.user.count({ where: user }),
      prisma.user.count({ where: { supportMessages: { some: UNREAD } } }),
      prisma.supportMessage.groupBy({
        by: ["userId"],
        where: { user },
        _max: { id: true },
        orderBy: { _max: { id: "desc" } },
        skip: (q.page - 1) * q.per_page,
        take: q.per_page,
      }),
    ]);
    const [rows, counts] = await Promise.all([
      prisma.supportMessage.findMany({
        where: { id: { in: groups.map((g) => g._max.id) } },
        include: { ...withAdmin, user: { select: person } },
        orderBy: { id: "desc" },
      }),
      prisma.supportMessage.groupBy({ by: ["userId"], where: { userId: { in: groups.map((g) => g.userId) }, ...UNREAD }, _count: true }),
    ]);
    const unreadOf = new Map(counts.map((c) => [c.userId, c._count]));
    res.json({
      data: rows.map((m) => ({ user: m.user, unread: unreadOf.get(m.userId) ?? 0, last_message: adminMessage(m) })),
      meta: { page: q.page, per_page: q.per_page, total, unread },
    });
  }),
);

r.get(
  "/admin/support/conversations/:id/messages",
  ah(async (req, res) => {
    const q = parse(messagePaging, req.query);
    const user = await findUser(req);
    const { rows, meta } = await listMessages(user.id, q, withAdmin);
    res.json({ user, data: rows.map(adminMessage), meta });
  }),
);

r.post(
  "/admin/support/conversations/:id/messages",
  ah(async (req, res) => {
    const { body } = parse(messageInput, req.body);
    const user = await findUser(req);
    res.status(201).json(adminMessage(await sendFromAdmin(req.user.id, user.id, body, withAdmin)));
  }),
);

// `last_id` = pesan terakhir yang tampil di layar admin, supaya pesan yang baru masuk tidak ikut ditandai.
r.patch(
  "/admin/support/conversations/:id/read",
  ah(async (req, res) => {
    const { last_id } = parse(z.object({ last_id: messageId }), req.body);
    const user = await findUser(req);
    await prisma.supportMessage.updateMany({ where: { userId: user.id, id: { lte: last_id }, ...UNREAD }, data: { readAt: new Date() } });
    res.json({ message: "Pesan ditandai sudah dibaca." });
  }),
);

export default r;

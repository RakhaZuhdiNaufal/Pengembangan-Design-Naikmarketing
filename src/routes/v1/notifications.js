import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { ah, notFound } from "../../lib/errors.js";
import { parse, s } from "../../lib/validate.js";
import { listPage, paging } from "./envelope.js";

const r = Router();
const ok = { data: { ok: true } };

r.get(
  "/notifications",
  ah(async (req, res) => {
    const where = { userId: req.user.id };
    const unread = await prisma.notification.count({ where: { ...where, readAt: null } });
    await listPage(res, parse(paging, req.query), prisma.notification, { where }, (n) => ({
      id: n.id, type: n.type, title: n.title, body: n.body, read_at: n.readAt, created_at: n.createdAt,
    }), { unread });
  }),
);

r.patch(
  "/notifications/read-all",
  ah(async (req, res) => {
    await prisma.notification.updateMany({ where: { userId: req.user.id, readAt: null }, data: { readAt: new Date() } });
    res.json(ok);
  }),
);

r.patch(
  "/notifications/:id/read",
  ah(async (req, res) => {
    const { id } = parse(z.object({ id: s.id }), req.params);
    const row = await prisma.notification.findFirst({ where: { id, userId: req.user.id } });
    if (!row) throw notFound("Notifikasi tidak ditemukan.");
    if (!row.readAt) await prisma.notification.update({ where: { id }, data: { readAt: new Date() } });
    res.json(ok);
  }),
);

export default r;

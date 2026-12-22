import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { ah, notFound, badRequest } from "../lib/errors.js";
import { parse, s, jsonSize } from "../lib/validate.js";
import { requireAuth, requireActive } from "../middleware/auth.js";

// Riwayat prompt per user (pengganti localStorage `dnm_history_v1`).
const r = Router();
r.use("/histories", requireAuth, requireActive);

const MAX_PER_USER = 500;
const MODES = [
  "banner", "carousel", "gridfeed", "thumbnail", "typography", "copywriting", "facecard", "menufb",
  "logoaffiliate", "tryonaffiliate", "reviewaffiliate", "storyboardaffiliate",
];

const MAX_SNAPSHOT_BYTES = 100 * 1024;
const entrySchema = z.object({
  mode: z.enum(MODES),
  label: z.string().trim().max(255).optional().nullable(),
  primaryColor: s.hexColor.optional().nullable(),
  prompt: z.string().trim().min(1).max(200_000),
  // Snapshot = isi form saat prompt dibuat (objek), dipakai tombol "pulihkan".
  snapshot: z
    .record(z.unknown(), { invalid_type_error: "Snapshot harus berupa objek." })
    .refine((v) => jsonSize(v) <= MAX_SNAPSHOT_BYTES, "Snapshot terlalu besar (maks 100 KB).")
    .optional()
    .nullable(),
  ts: z.number().int().min(0).refine((v) => v <= Date.now() + 86_400_000, "Waktu riwayat tidak valid.").optional(),
});
const idParam = z.object({ id: s.id });

// Format sama dengan entri riwayat di frontend: { id, ts, mode, label, primaryColor, prompt, snapshot }
const toEntry = (h) => ({
  id: h.id,
  ts: h.createdAt.getTime(),
  mode: h.mode,
  label: h.label,
  primaryColor: h.primaryColor,
  prompt: h.prompt,
  snapshot: h.snapshot,
});

export async function trimHistories(userId) {
  const old = await prisma.promptHistory.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    skip: MAX_PER_USER,
    select: { id: true },
  });
  if (old.length) await prisma.promptHistory.deleteMany({ where: { id: { in: old.map((o) => o.id) } } });
}

r.get(
  "/histories",
  ah(async (req, res) => {
    const q = parse(
      z.object({
        mode: z.enum(MODES).optional(),
        page: s.paging.shape.page,
        per_page: z.coerce.number().int().min(1).max(100).default(30),
      }),
      req.query,
    );
    const where = { userId: req.user.id, ...(q.mode ? { mode: q.mode } : {}) };
    const [total, rows] = await Promise.all([
      prisma.promptHistory.count({ where }),
      prisma.promptHistory.findMany({ where, orderBy: { createdAt: "desc" }, skip: (q.page - 1) * q.per_page, take: q.per_page }),
    ]);
    res.json({ data: rows.map(toEntry), meta: { page: q.page, per_page: q.per_page, total } });
  }),
);

r.post(
  "/histories",
  ah(async (req, res) => {
    const b = parse(entrySchema, req.body);
    const h = await prisma.promptHistory.create({
      data: { userId: req.user.id, mode: b.mode, label: b.label, primaryColor: b.primaryColor, prompt: b.prompt, snapshot: b.snapshot ?? undefined },
    });
    await trimHistories(req.user.id);
    res.status(201).json(toEntry(h));
  }),
);

// Import file JSON hasil "Export riwayat" di Pengaturan.
r.post(
  "/histories/import",
  ah(async (req, res) => {
    const list = Array.isArray(req.body) ? req.body : req.body?.entries;
    if (!Array.isArray(list)) throw badRequest("File riwayat harus berupa daftar (array) hasil export.");
    const entries = parse(z.array(entrySchema.passthrough()).min(1, "File riwayat kosong.").max(MAX_PER_USER), list);
    await prisma.promptHistory.createMany({
      data: entries.map((e) => ({
        userId: req.user.id,
        mode: e.mode,
        label: e.label ?? null,
        primaryColor: e.primaryColor ?? null,
        prompt: e.prompt,
        snapshot: e.snapshot ?? undefined,
        createdAt: e.ts ? new Date(e.ts) : new Date(),
      })),
    });
    await trimHistories(req.user.id);
    res.status(201).json({ message: `Import ${entries.length} entri sukses.`, imported: entries.length });
  }),
);

r.delete(
  "/histories/:id",
  ah(async (req, res) => {
    const { id } = parse(idParam, req.params);
    const del = await prisma.promptHistory.deleteMany({ where: { id, userId: req.user.id } });
    if (!del.count) throw notFound("Riwayat tidak ditemukan.");
    res.json({ message: "Riwayat dihapus." });
  }),
);

r.delete(
  "/histories",
  ah(async (req, res) => {
    const del = await prisma.promptHistory.deleteMany({ where: { userId: req.user.id } });
    res.json({ message: `${del.count} riwayat dihapus.` });
  }),
);

export default r;

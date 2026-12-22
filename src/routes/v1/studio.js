import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { ah, HttpError, notFound } from "../../lib/errors.js";
import { jsonSize, parse, s } from "../../lib/validate.js";
import { trimHistories } from "../histories.js";
import { SERVICES } from "../../services/catalog.js";
import { checkQuota, currentSubscription, estimateUsage, quotaOf } from "../../services/subscriptions.js";
import { listPage, paging } from "./envelope.js";

const r = Router();
const MAX_IMPORT = 200;
const slug = z.enum(SERVICES.map((x) => x.slug));

const historySchema = z.object({
  service: slug,
  title: z.string().trim().transform((v) => v.slice(0, 255)).nullish(),
  prompt: z.string().max(200_000),
  form_state: z
    .record(z.unknown())
    .refine((v) => jsonSize(v) <= 100 * 1024, "Isian form terlalu besar (maks 100 KB).")
    .nullish(),
});
const importSchema = z.object({
  entries: z.array(historySchema.extend({ created_at: z.coerce.date() })).min(1).max(MAX_IMPORT),
});

const toRow = (userId, h) => ({
  userId, mode: h.service, label: h.title ?? null, prompt: h.prompt, snapshot: h.form_state ?? undefined,
});
const toHistory = (h) => ({
  id: h.id, service: h.mode, title: h.label ?? "", prompt: h.prompt, form_state: h.snapshot ?? {}, created_at: h.createdAt,
});

r.get("/services", (_req, res) => res.json({ data: SERVICES }));

r.get(
  "/prompt-histories",
  ah(async (req, res) => {
    const q = parse(paging.extend({ service: slug.optional(), search: z.string().trim().max(100).optional() }), req.query);
    const where = { userId: req.user.id, mode: q.service, ...(q.search ? { label: { contains: q.search } } : {}) };
    await listPage(res, q, prisma.promptHistory, { where }, toHistory);
  }),
);

r.post(
  "/prompt-histories",
  ah(async (req, res) => {
    const row = await prisma.promptHistory.create({ data: toRow(req.user.id, parse(historySchema, req.body)) });
    await trimHistories(req.user.id);
    res.status(201).json({ data: toHistory(row) });
  }),
);

// Memindahkan riwayat lama dari localStorage, sekali per akun.
r.post(
  "/prompt-histories/import",
  ah(async (req, res) => {
    const { entries } = parse(importSchema, req.body);
    const userId = req.user.id;
    const now = new Date();
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.user.updateMany({ where: { id: userId, historyImportedAt: null }, data: { historyImportedAt: now } });
      if (!count) throw new HttpError(409, "Riwayat lama sudah pernah diimpor.");
      await tx.promptHistory.createMany({
        data: entries.map((e) => ({ ...toRow(userId, e), createdAt: e.created_at > now ? now : e.created_at })),
      });
    });
    await trimHistories(userId);
    res.status(201).json({ data: { imported: entries.length } });
  }),
);

r.delete(
  "/prompt-histories/:id",
  ah(async (req, res) => {
    const { id } = parse(z.object({ id: s.id }), req.params);
    const { count } = await prisma.promptHistory.deleteMany({ where: { id, userId: req.user.id } });
    if (!count) throw notFound("Riwayat tidak ditemukan.");
    res.json({ data: { ok: true } });
  }),
);

r.delete(
  "/prompt-histories",
  ah(async (req, res) => {
    await prisma.promptHistory.deleteMany({ where: { userId: req.user.id } });
    res.json({ data: { ok: true } });
  }),
);

r.get(
  "/usage/summary",
  ah(async (req, res) => {
    const sub = await currentSubscription(req.user.id);
    res.json({
      data: {
        ...(await quotaOf(sub)),
        image_quota: sub.imageQuota,
        token_quota: sub.tokenQuota,
        images_used: sub.imagesUsed,
        tokens_used: sub.tokensUsed,
        daily_image_limit: sub.plan.dailyImageLimit,
        resets_at: sub.periodEnd,
      },
    });
  }),
);

r.get(
  "/usage/history",
  ah(async (req, res) => {
    await listPage(res, parse(paging, req.query), prisma.usageLedger, { where: { userId: req.user.id } }, (l) => ({
      id: l.id, type: l.type, images: l.images, tokens: l.tokens, note: l.note, created_at: l.createdAt,
    }));
  }),
);

const estimateSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text") }),
  ...["image", "image_edit"].map((type) =>
    z.object({
      type: z.literal(type),
      quality: z.enum(["low", "medium", "high"]),
      size: z.enum(["1024x1024", "1024x1536", "1536x1024"]),
      n: z.coerce.number().int().min(1).max(10),
    }),
  ),
]);

r.get(
  "/usage/estimate",
  ah(async (req, res) => {
    const need = estimateUsage(parse(estimateSchema, req.query));
    const quota = await quotaOf(await currentSubscription(req.user.id));
    try {
      checkQuota(quota, need);
      res.json({ data: { ...need, sufficient: true } });
    } catch (e) {
      if (!(e instanceof HttpError)) throw e;
      res.json({ data: { ...need, sufficient: false, reason: e.message } });
    }
  }),
);

export default r;

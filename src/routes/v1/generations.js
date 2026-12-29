import path from "node:path";
import { Router } from "express";
import { z } from "zod";
import { config } from "../../config.js";
import { prisma } from "../../lib/prisma.js";
import { ah, notFound } from "../../lib/errors.js";
import { jsonSize, parse, s } from "../../lib/validate.js";
import { limiter } from "../../middleware/rateLimit.js";
import { SERVICES } from "../../services/catalog.js";
import {
  cancelGeneration, closeStale, createGeneration, deleteGeneration, GENERATION_DIR, getGeneration, SIZE_BY_RATIO,
} from "../../services/generations.js";
import { listPage, paging } from "./envelope.js";

const r = Router();
const limit = limiter(20);
const slug = z.enum(SERVICES.map((x) => x.slug));
const type = z.enum(["image", "image_edit", "text"]);

const common = {
  service: slug,
  input: z.record(z.unknown()).refine((v) => jsonSize(v) <= 100 * 1024, "Isian form terlalu besar (maks 100 KB).").default({}),
};
const prompts = z.array(z.string().trim().min(1).max(20_000)).max(4);
const options = z.object({
  n: z.number().int().min(1).max(4),
  quality: z.enum(["low", "medium", "high"]),
  aspect_ratio: z.enum(Object.keys(SIZE_BY_RATIO)),
});
const requestSchema = z.discriminatedUnion("type", [
  z.object({ ...common, type: z.literal("image"), prompts: prompts.min(1), options }),
  z.object({
    ...common, type: z.literal("image_edit"), prompts: prompts.optional(), options,
    upload_ids: z.array(s.id).min(1, "Unggah foto produk lebih dulu.").max(4),
  }),
  z.object({ ...common, type: z.literal("text"), prompts: prompts.optional(), options: z.object({}).default({}) }),
]);
const listSchema = paging.extend({
  service: slug.optional(),
  type: type.optional(),
  status: z.enum(["queued", "processing", "succeeded", "failed", "rejected", "cancelled"]).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

const idOf = (req) => parse(z.object({ id: s.id }), { id: req.params.id }).id;
const keyOf = (req) => req.get("idempotency-key")?.slice(0, 100) || null;

const toGeneration = (g) => ({
  id: g.id,
  service: g.service,
  type: g.type,
  status: g.status,
  options: g.options,
  size: g.size || null,
  prompt: [...new Set(g.prompts)].join("\n\n"),
  images_reserved: g.imagesReserved,
  tokens_estimated: g.tokensEstimated,
  total_tokens: g.totalTokens,
  error: g.error && { message: g.error },
  assets: g.assets.map((a) =>
    a.file
      ? { id: a.id, kind: "image", mime: a.mime, url: `${config.appUrl.replace(/\/+$/, "")}/uploads/generations/${a.file}` }
      : { id: a.id, kind: "text", text_content: a.text },
  ),
  created_at: g.createdAt,
  finished_at: g.finishedAt,
});

const sendCreated = (res, { gen, quota }) =>
  res.status(202).json({
    data: { id: gen.id, status: gen.status, images_reserved: gen.imagesReserved, tokens_estimated: gen.tokensEstimated, quota },
  });

r.post(
  "/generations",
  limit,
  ah(async (req, res) => {
    const { upload_ids: uploadIds, ...body } = parse(requestSchema, req.body);
    sendCreated(res, await createGeneration(req.user.id, { ...body, uploadIds }, keyOf(req)));
  }),
);

r.post(
  "/generations/:id/regenerate",
  limit,
  ah(async (req, res) => {
    const old = await getGeneration(req.user.id, idOf(req));
    sendCreated(res, await createGeneration(req.user.id, { ...old, uploadIds: old.uploadIds ?? [] }, keyOf(req)));
  }),
);

r.get(
  "/generations",
  ah(async (req, res) => {
    const q = parse(listSchema, req.query);
    await closeStale(req.user.id);
    const where = { userId: req.user.id, service: q.service, type: q.type, status: q.status, createdAt: { gte: q.from, lte: q.to } };
    await listPage(res, q, prisma.generation, { where, include: { assets: true } }, toGeneration);
  }),
);

r.get(
  "/generations/:id",
  ah(async (req, res) => res.json({ data: toGeneration(await getGeneration(req.user.id, idOf(req))) })),
);

r.post(
  "/generations/:id/cancel",
  ah(async (req, res) => res.json({ data: toGeneration(await cancelGeneration(req.user.id, idOf(req))) })),
);

r.get(
  "/generations/:id/assets/:assetId/download",
  ah(async (req, res) => {
    const gen = await getGeneration(req.user.id, idOf(req));
    const asset = gen.assets.find((a) => String(a.id) === req.params.assetId);
    if (!asset) throw notFound("Berkas tidak ditemukan.");
    if (!asset.file) return res.type("txt").attachment(`${gen.service}-${asset.id}.txt`).send(asset.text);
    await new Promise((resolve, reject) =>
      res.download(asset.file, `${gen.service}-${asset.id}${path.extname(asset.file)}`, { root: GENERATION_DIR }, (e) => {
        if (e && !res.headersSent) return reject(e.status === 404 ? notFound("Berkas tidak ditemukan.") : e);
        resolve();
      }),
    );
  }),
);

r.delete(
  "/generations/:id",
  ah(async (req, res) => {
    await deleteGeneration(req.user.id, idOf(req));
    res.json({ data: { ok: true } });
  }),
);

export default r;

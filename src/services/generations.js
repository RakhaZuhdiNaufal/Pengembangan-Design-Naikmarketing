// Generate: potong kuota → buat hasil di latar belakang → simpan, atau kembalikan kuota.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { config } from "../config.js";
import { prisma } from "../lib/prisma.js";
import { badRequest, HttpError, notFound } from "../lib/errors.js";
import * as cloudflare from "../lib/cloudflare.js";
import * as openai from "../lib/openai.js";
import { promptFromInput } from "../prompts/index.js";
import { SERVICES } from "./catalog.js";
import { removeFile, saveImage } from "./files.js";
import { notify } from "./notifications.js";
import { currentSubscription, estimateUsage, lockUser, quotaOf, reserveQuota, returnQuota } from "./subscriptions.js";

export const GENERATION_DIR = path.join(config.uploadDir, "generations");
const PRODUCT_DIR = path.join(config.uploadDir, "products"); // tidak dibuka lewat URL
export const SIZE_BY_RATIO = { "1:1": "1024x1024", "4:5": "1024x1536", "9:16": "1024x1536", "16:9": "1536x1024" };
const RUNNING = ["queued", "processing"];
const STALE_MS = 5 * 60_000; // lebih lama dari batas waktu semua penyedia

// OpenAI dipakai begitu key-nya ada; sebelum itu Cloudflare.
function provider() {
  if (config.openai.apiKey) return openai;
  if (config.cloudflare.accountId && config.cloudflare.apiToken) return cloudflare;
  throw new HttpError(503, "Generate AI belum dikonfigurasi di server.");
}

const removeFiles = (assets) => Promise.all(assets.filter((a) => a.file).map((a) => removeFile(GENERATION_DIR, a.file)));

export async function saveUpload(userId, buf) {
  const saved = await saveImage(PRODUCT_DIR, buf);
  return prisma.upload.create({ data: { userId, ...saved } });
}

async function readPhotos(userId, ids) {
  const rows = await prisma.upload.findMany({ where: { id: { in: ids }, userId } });
  if (!ids.length || rows.length !== new Set(ids).size) throw badRequest("Unggah foto produk lebih dulu.");
  return Promise.all(rows.map(async (r) => ({ data: await readFile(path.join(PRODUCT_DIR, r.file)), mime: r.mime })));
}

function checkPlan(plan, service, type, { n, quality }, size) {
  if (!plan.services.includes(service.slug))
    throw new HttpError(403, `Layanan ${service.name} tidak termasuk plan ${plan.name}.`, { code: "PLAN_REQUIRED" });
  if (type === "text") return;
  if (n > plan.maxImagesPerRequest) throw badRequest("Jumlah gambar melebihi batas plan.");
  if (!plan.allowedQualities.includes(quality) || !plan.allowedSizes.includes(size))
    throw new HttpError(403, "Kualitas atau ukuran ini tidak termasuk plan kamu.", { code: "PLAN_REQUIRED" });
}

// Tanpa `prompts`, prompt disusun dari isian form (`input`).
export async function createGeneration(userId, { service: slug, type, input, prompts, options, uploadIds = [] }, idempotencyKey = null) {
  const service = SERVICES.find((s) => s.slug === slug);
  if (!service.capabilities.includes(type)) throw badRequest("Layanan ini tidak mendukung jenis generate tersebut.");
  const ai = provider();
  const isText = type === "text";
  if (!prompts?.length) prompts = Array(isText ? 1 : options.n).fill(promptFromInput(slug, input));
  if (prompts.length !== (isText ? 1 : options.n)) throw badRequest("Jumlah prompt harus sama dengan jumlah hasil.");
  const photos = type === "image_edit" ? await readPhotos(userId, uploadIds) : [];
  const size = isText ? "" : SIZE_BY_RATIO[options.aspect_ratio];
  const need = estimateUsage({ type, quality: options.quality, size, n: options.n });

  await currentSubscription(userId); // memperbarui periode yang sudah habis
  const { gen, plan } = await prisma.$transaction(async (tx) => {
    await lockUser(tx, userId);
    // Kirim ulang dengan kunci yang sama tidak memotong kuota dua kali.
    const same = idempotencyKey && (await tx.generation.findUnique({ where: { userId_idempotencyKey: { userId, idempotencyKey } } }));
    if (same) return { gen: same };
    const sub = await tx.subscription.findUniqueOrThrow({ where: { userId }, include: { plan: true } });
    checkPlan(sub.plan, service, type, options, size);
    await reserveQuota(tx, sub, need, service.name);
    const data = { userId, idempotencyKey, service: slug, type, prompts, options, uploadIds, size, imagesReserved: need.images, tokensEstimated: need.tokens };
    return { gen: await tx.generation.create({ data }), plan: sub.plan };
  });
  if (plan) run(gen, ai, photos, plan.maxOutputTokens).catch((e) => console.error("[generate]", gen.id, e));
  return { gen, quota: await quotaOf(await currentSubscription(userId)) };
}

// Panjang teks mengikuti plan. Tanpa arahan ini jawabannya terpotong di tengah.
const lengthHint = (maxTokens) =>
  `Batas jawaban sekitar ${Math.floor(maxTokens * 0.25)} kata. Semua section harus selesai utuh di dalam batas itu: tulis singkat dan kurangi jumlah variasi per section kalau perlu.`;

async function run(gen, ai, photos, maxTokens) {
  const { count } = await prisma.generation.updateMany({ where: { id: gen.id, status: "queued" }, data: { status: "processing" } });
  if (!count) return; // sudah dibatalkan
  const results = await Promise.allSettled(
    gen.prompts.map(async (prompt) => {
      if (gen.type === "text") return ai.generateText({ system: lengthHint(maxTokens), prompt, maxTokens });
      const { data, tokens } = await ai.generateImage({ prompt, size: gen.size, quality: gen.options.quality, photos });
      const saved = await saveImage(GENERATION_DIR, data).catch((e) => {
        throw new Error("Hasil dari penyedia tidak bisa disimpan.", { cause: e });
      });
      return { ...saved, tokens };
    }),
  );
  const done = results.filter((r) => r.status === "fulfilled").map((r) => r.value);
  const errors = results.filter((r) => r.status === "rejected").map((r) => r.reason);
  for (const e of errors) if (!(e instanceof HttpError)) console.error("[generate]", gen.id, e);

  if (done.length) {
    // Penyedia yang tidak melaporkan token dihitung sesuai perkiraan.
    const each = gen.tokensEstimated / gen.prompts.length;
    const totalTokens = Math.round(done.reduce((sum, x) => sum + (x.tokens ?? each), 0));
    if (!(await finish(gen.id, "succeeded", { assets: done, totalTokens }))) await removeFiles(done);
    return;
  }
  const known = errors.find((e) => e instanceof HttpError);
  await finish(gen.id, known?.extra.code === "CONTENT_REJECTED" ? "rejected" : "failed", { error: known?.message });
}

// Menutup generate tepat satu kali dan mengembalikan kuota yang tidak terpakai. false = sudah ditutup proses lain.
async function finish(id, status, { assets = [], totalTokens = 0, error = "Hasil gagal dibuat. Coba lagi.", from = RUNNING } = {}) {
  const { userId } = await prisma.generation.findUniqueOrThrow({ where: { id } });
  return prisma.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const ok = status === "succeeded";
    const { count } = await tx.generation.updateMany({
      where: { id, status: { in: from } },
      data: { status, finishedAt: new Date(), ...(ok ? { totalTokens } : { error: `${error} Kuotamu sudah dikembalikan.` }) },
    });
    if (!count) return false;
    const gen = await tx.generation.findUniqueOrThrow({ where: { id } });
    if (ok) await tx.generationAsset.createMany({ data: assets.map(({ file, mime, text }) => ({ generationId: id, file, mime, text })) });
    const images = gen.imagesReserved - assets.filter((a) => a.file).length;
    await returnQuota(tx, userId, gen.createdAt, {
      type: images ? "release" : "settle",
      images,
      tokens: gen.tokensEstimated - totalTokens,
      note: !ok ? "Generate tidak berhasil" : images ? "Sebagian gambar gagal" : "Penyesuaian token aktual",
    });
    if (ok) {
      const name = SERVICES.find((s) => s.slug === gen.service)?.name ?? gen.service;
      await notify(tx, userId, "generation", "Hasil siap", `Hasil ${name} selesai dibuat.`);
    }
    return true;
  });
}

// Generate yang terputus (mis. server restart) ditutup supaya kuotanya kembali.
export async function closeStale(userId) {
  const stale = await prisma.generation.findMany({
    where: { userId, status: { in: RUNNING }, createdAt: { lt: new Date(Date.now() - STALE_MS) } },
    select: { id: true },
  });
  for (const { id } of stale) await finish(id, "failed");
}

export async function getGeneration(userId, id) {
  await closeStale(userId);
  const gen = await prisma.generation.findFirst({ where: { id, userId }, include: { assets: true } });
  if (!gen) throw notFound("Hasil generate tidak ditemukan.");
  return gen;
}

export async function cancelGeneration(userId, id) {
  await getGeneration(userId, id);
  if (!(await finish(id, "cancelled", { error: "Dibatalkan.", from: ["queued"] })))
    throw new HttpError(409, "Proses sudah berjalan, tidak bisa dibatalkan.");
  return getGeneration(userId, id);
}

export async function deleteGeneration(userId, id) {
  const gen = await getGeneration(userId, id);
  if (RUNNING.includes(gen.status)) throw new HttpError(409, "Tunggu sampai prosesnya selesai.");
  await prisma.generation.deleteMany({ where: { id, userId } });
  await removeFiles(gen.assets);
}

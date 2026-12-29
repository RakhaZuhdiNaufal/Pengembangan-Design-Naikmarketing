// Plan dan kuota per user. Siklusnya: aktif → tenggang 3 hari → kembali ke Free (spesifikasi 4.4).
import { prisma } from "../lib/prisma.js";
import { badRequest, HttpError, notFound } from "../lib/errors.js";
import { notify } from "./notifications.js";

const DAY = 24 * 60 * 60 * 1000;
const GRACE_MS = 3 * DAY;
const FREE = "free";

const isFree = (sub) => sub.plan.slug === FREE;
const graceEnd = (sub) => new Date(sub.periodEnd.getTime() + (isFree(sub) ? 0 : GRACE_MS));
const find = (db, userId) => db.subscription.findUnique({ where: { userId }, include: { plan: true } });
const left = (sub) => ({
  images: Math.max(0, sub.imageQuota - sub.imagesUsed),
  tokens: Math.max(0, sub.tokenQuota - sub.tokensUsed),
});

// Perubahan plan satu user harus bergantian. Panggil paling awal di dalam transaksi.
export const lockUser = (tx, userId) => tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;

export async function grantPlan(tx, userId, plan, planOrderId = null) {
  const old = await find(tx, userId);
  const now = new Date();
  // Ganti plan di tengah periode: sisa kuota berbayar dibawa.
  const carry = old && !isFree(old) && old.periodEnd > now ? left(old) : { images: 0, tokens: 0 };
  const data = {
    planId: plan.id,
    planOrderId,
    startedAt: now,
    periodEnd: new Date(now.getTime() + (plan.billingPeriod === "yearly" ? 365 : 30) * DAY),
    imageQuota: plan.imageQuota + carry.images,
    tokenQuota: plan.tokenQuota + carry.tokens,
    imagesUsed: 0,
    tokensUsed: 0,
  };
  await tx.usageLedger.create({
    data: { userId, type: "plan_grant", images: plan.imageQuota, tokens: plan.tokenQuota, note: `Plan ${plan.name}` },
  });
  return tx.subscription.upsert({ where: { userId }, create: { userId, ...data }, update: data, include: { plan: true } });
}

// Sisa kuota hangus lalu kembali ke Free.
export async function dropToFree(tx, sub, note) {
  const rest = left(sub);
  await tx.usageLedger.create({ data: { userId: sub.userId, type: "expire", images: -rest.images, tokens: -rest.tokens, note } });
  await tx.subscription.delete({ where: { id: sub.id } });
  return grantPlan(tx, sub.userId, await tx.plan.findUniqueOrThrow({ where: { slug: FREE } }));
}

// Plan yang berlaku sekarang. User baru otomatis mendapat Free; periode yang habis diperbarui di sini.
export async function currentSubscription(userId) {
  const sub = await find(prisma, userId);
  if (sub && graceEnd(sub) > new Date()) return sub;
  return prisma.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const fresh = await find(tx, userId);
    if (fresh && graceEnd(fresh) > new Date()) return fresh;
    if (fresh && !isFree(fresh)) {
      await notify(tx, userId, "subscription", "Plan berakhir", `Masa aktif Plan ${fresh.plan.name} sudah habis. Akunmu kembali ke Free.`);
      return dropToFree(tx, fresh, "Masa tenggang habis");
    }
    return grantPlan(tx, userId, await tx.plan.findUniqueOrThrow({ where: { slug: FREE } }));
  });
}

// Plan diganti admin tanpa pembayaran.
export async function setPlan(userId, slug) {
  await currentSubscription(userId); // tutup periode yang sudah habis lebih dulu
  await prisma.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const plan = await tx.plan.findUnique({ where: { slug } });
    if (!plan) throw notFound("Plan tidak ditemukan.");
    const sub = await find(tx, userId);
    if (sub.planId === plan.id && isFree(sub)) throw badRequest("User sudah memakai plan Free.");
    if (slug === FREE) await dropToFree(tx, sub, "Diganti admin");
    else await grantPlan(tx, userId, plan);
    await notify(tx, userId, "subscription", "Plan diganti", `Admin mengganti planmu ke ${plan.name}.`);
  });
}

export async function adjustQuota(userId, { images, tokens, note }) {
  await currentSubscription(userId);
  await prisma.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const sub = await find(tx, userId);
    const rest = left(sub);
    if (rest.images + images < 0 || rest.tokens + tokens < 0) {
      throw badRequest(`Pengurangan melebihi sisa kuota (${rest.images} gambar, ${rest.tokens} token).`);
    }
    await tx.subscription.update({
      where: { id: sub.id },
      data: { imageQuota: { increment: images }, tokenQuota: { increment: tokens } },
    });
    await tx.usageLedger.create({ data: { userId, type: "admin_adjust", images, tokens, note } });
  });
}

// Batas harian dihitung per hari WIB (UTC+7).
function startOfDay() {
  const wib = 7 * 60 * 60 * 1000;
  return new Date(Math.floor((Date.now() + wib) / DAY) * DAY - wib);
}

export async function quotaOf(sub, db = prisma) {
  const today = await db.usageLedger.aggregate({
    where: { userId: sub.userId, type: { in: ["reserve", "release"] }, createdAt: { gte: startOfDay() } },
    _sum: { images: true },
  });
  const rest = left(sub);
  return {
    images_left: rest.images,
    tokens_left: rest.tokens,
    daily_images_left: Math.max(0, sub.plan.dailyImageLimit + (today._sum.images ?? 0)),
  };
}

const TOKENS = { low: 272, medium: 1056, high: 4160 };
const PROMPT_TOKENS = 300;

export function estimateUsage({ type, quality, size, n }) {
  if (type === "text") return { images: 0, tokens: 1100 };
  const factor = size === "1024x1024" ? 1 : 1.5;
  return { images: n, tokens: Math.round(n * TOKENS[quality] * factor + PROMPT_TOKENS) };
}

export function checkQuota(quota, need) {
  for (const [key, label] of [["images", "gambar"], ["tokens", "token"]]) {
    const remaining = quota[`${key}_left`];
    if (need[key] > remaining) {
      throw new HttpError(402, `Kuota ${label} periode ini tidak cukup. Dibutuhkan ${need[key]}, sisa ${remaining}.`, {
        code: "QUOTA_EXCEEDED",
        details: { quota: key, required: need[key], remaining },
      });
    }
  }
  if (need.images > quota.daily_images_left) {
    throw new HttpError(429, `Batas harian tercapai. Sisa hari ini ${quota.daily_images_left} gambar.`, { code: "DAILY_LIMIT_REACHED" });
  }
}

// Kuota dipotong sebelum generate dimulai. Panggil setelah lockUser di transaksi yang sama.
export async function reserveQuota(tx, sub, need, note) {
  checkQuota(await quotaOf(sub, tx), need);
  await tx.subscription.update({
    where: { id: sub.id },
    data: { imagesUsed: { increment: need.images }, tokensUsed: { increment: need.tokens } },
  });
  await tx.usageLedger.create({ data: { userId: sub.userId, type: "reserve", images: -need.images, tokens: -need.tokens, note } });
}

// `since` = waktu kuota dipotong. Kalau plan sudah berganti sejak itu, kuota periode baru tidak ikut bertambah.
export async function returnQuota(tx, userId, since, { type, images, tokens, note }) {
  if (!images && !tokens) return;
  await tx.subscription.updateMany({
    where: { userId, startedAt: { lte: since } },
    data: { imagesUsed: { decrement: images }, tokensUsed: { decrement: tokens } },
  });
  await tx.usageLedger.create({ data: { userId, type, images, tokens, note } });
}

export const publicPlan = (p) => ({
  id: p.id,
  slug: p.slug,
  name: p.name,
  description: p.description,
  badge: p.badge,
  price: p.price,
  strike_price: p.strikePrice,
  billing_period: p.billingPeriod,
  image_quota: p.imageQuota,
  token_quota: p.tokenQuota,
  daily_image_limit: p.dailyImageLimit,
  max_images_per_request: p.maxImagesPerRequest,
  max_output_tokens: p.maxOutputTokens,
  allowed_qualities: p.allowedQualities,
  allowed_sizes: p.allowedSizes,
  gallery_retention_days: p.galleryRetentionDays,
  services: p.services,
});

export function publicSubscription(sub) {
  const grace = sub.periodEnd <= new Date();
  return {
    id: sub.id,
    status: grace ? "grace" : "active",
    started_at: sub.startedAt,
    current_period_end: sub.periodEnd,
    grace_until: grace ? graceEnd(sub) : null,
    plan: publicPlan(sub.plan),
  };
}

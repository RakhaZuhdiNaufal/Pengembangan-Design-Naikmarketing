// Panel admin: plan, order plan, langganan & kuota user, dan pemakaian AI.
// Dipasang di admin.js, sesudah pemeriksaan hak admin.
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { ah, badRequest, HttpError, notFound } from "../lib/errors.js";
import { publicUser } from "../lib/serialize.js";
import { idParam, listQuery, notEmpty, parse, s } from "../lib/validate.js";
import { SERVICES } from "../services/catalog.js";
import { markPlanOrderPaid, publicInvoice, publicPlanOrder } from "../services/planOrders.js";
import { adjustQuota, currentSubscription, publicPlan, publicSubscription, quotaOf, setPlan } from "../services/subscriptions.js";

const r = Router();
const userOf = (u) => ({ id: u.id, name: u.name, email: u.email });

async function sendPage(res, q, model, args, toPublic) {
  const [total, rows] = await Promise.all([
    model.count({ where: args.where }),
    model.findMany({ orderBy: { id: "desc" }, ...args, skip: (q.page - 1) * q.per_page, take: q.per_page }),
  ]);
  res.json({ data: rows.map(toPublic), meta: { page: q.page, per_page: q.per_page, total } });
}

async function findUser(req) {
  const { id } = parse(idParam, req.params);
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw notFound("User tidak ditemukan.");
  return user;
}

// ---- Plan ----
const count = z.number().int().min(0).max(1_000_000_000);
const planBase = z.object({
  slug: s.code.transform((v) => v.toLowerCase()),
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(255),
  badge: z.string().trim().max(40).nullable().optional(),
  price: s.money,
  strike_price: s.money.nullable().optional(),
  billing_period: z.enum(["monthly", "yearly"]),
  image_quota: count,
  token_quota: count,
  daily_image_limit: count,
  max_images_per_request: z.number().int().min(1).max(4),
  max_output_tokens: z.number().int().min(100).max(16_000),
  allowed_qualities: z.array(z.enum(["low", "medium", "high"])).min(1),
  allowed_sizes: z.array(z.enum(["1024x1024", "1024x1536", "1536x1024"])).min(1),
  gallery_retention_days: z.number().int().min(1).max(3650),
  services: z.array(z.enum(SERVICES.map((x) => x.slug))).min(1),
  is_active: z.boolean().optional(),
}).strict();

const planData = (b) => ({
  slug: b.slug,
  name: b.name,
  description: b.description,
  badge: b.badge,
  price: b.price,
  strikePrice: b.strike_price,
  billingPeriod: b.billing_period,
  imageQuota: b.image_quota,
  tokenQuota: b.token_quota,
  dailyImageLimit: b.daily_image_limit,
  maxImagesPerRequest: b.max_images_per_request,
  maxOutputTokens: b.max_output_tokens,
  allowedQualities: b.allowed_qualities,
  allowedSizes: b.allowed_sizes,
  galleryRetentionDays: b.gallery_retention_days,
  services: b.services,
  isActive: b.is_active,
});

// Free diberikan otomatis ke semua user, jadi harus selalu ada dan gratis.
function checkPlan({ slug, price, strikePrice, isActive }) {
  if (slug === "free" && (price !== 0 || isActive === false)) throw badRequest("Plan Free harus gratis dan tetap aktif.");
  if (slug !== "free" && price < 1000) throw badRequest("Harga minimal Rp1.000.");
  if (strikePrice != null && strikePrice <= price) throw badRequest("Harga coret harus lebih besar dari harga.");
}

const adminPlan = (p) => ({ ...publicPlan(p), is_active: p.isActive, subscribers: p._count.subscriptions });
const withCount = { include: { _count: { select: { subscriptions: true } } } };

r.get("/admin/plans", ah(async (_req, res) => {
  res.json({ data: (await prisma.plan.findMany({ ...withCount, orderBy: { price: "asc" } })).map(adminPlan) });
}));

r.post("/admin/plans", ah(async (req, res) => {
  const data = planData(parse(planBase, req.body));
  checkPlan(data);
  res.status(201).json(adminPlan(await prisma.plan.create({ data, ...withCount })));
}));

// Harga dan jatah kuota baru berlaku mulai pembelian berikutnya; batas pemakaian langsung berlaku.
r.patch("/admin/plans/:id", ah(async (req, res) => {
  const { id } = parse(idParam, req.params);
  const data = planData(parse(notEmpty(planBase.omit({ slug: true }).partial().strict()), req.body));
  const current = await prisma.plan.findUnique({ where: { id } });
  if (!current) throw notFound("Plan tidak ditemukan.");
  checkPlan({
    slug: current.slug,
    price: data.price ?? current.price,
    strikePrice: data.strikePrice === undefined ? current.strikePrice : data.strikePrice,
    isActive: data.isActive,
  });
  res.json(adminPlan(await prisma.plan.update({ where: { id }, data, ...withCount })));
}));

// ---- Order plan ----
const adminOrder = (o) => ({
  ...publicPlanOrder(o),
  user: userOf(o.user),
  invoice_number: o.invoice && publicInvoice({ ...o.invoice, planOrder: o }).invoice_number,
});
const orderInclude = { plan: true, user: true, invoice: true };

r.get("/admin/plan-orders", ah(async (req, res) => {
  const q = parse(listQuery(["pending", "paid", "failed", "expired", "cancelled", "refunded"]), req.query);
  const where = {
    status: q.status,
    ...(q.q ? { OR: [{ orderCode: { contains: q.q } }, { user: { email: { contains: q.q } } }] } : {}),
  };
  await sendPage(res, q, prisma.planOrder, { where, include: orderInclude }, adminOrder);
}));

// Untuk pembayaran di luar Midtrans, mis. transfer langsung.
r.post("/admin/plan-orders/:code/mark-paid", ah(async (req, res) => {
  const { code } = parse(z.object({ code: s.orderCode }), req.params);
  await markPlanOrderPaid(code);
  const order = await prisma.planOrder.findUnique({ where: { orderCode: code }, include: orderInclude });
  res.json({ message: "Order ditandai lunas, plan diaktifkan.", order: adminOrder(order) });
}));

// ---- Langganan & kuota user ----
async function sendUser(res, user, message) {
  const sub = await currentSubscription(user.id);
  const [generations, planOrders] = await Promise.all([
    prisma.generation.count({ where: { userId: user.id } }),
    prisma.planOrder.count({ where: { userId: user.id, status: "paid" } }),
  ]);
  res.json({
    message,
    user: publicUser(user),
    subscription: publicSubscription(sub),
    quota: await quotaOf(sub),
    generations,
    paid_plan_orders: planOrders,
  });
}

r.get("/admin/users/:id", ah(async (req, res) => sendUser(res, await findUser(req))));

r.post("/admin/users/:id/plan", ah(async (req, res) => {
  const { plan_slug: slug } = parse(z.object({ plan_slug: s.code }), req.body);
  const user = await findUser(req);
  await setPlan(user.id, slug);
  await sendUser(res, user, "Plan user diganti.");
}));

const delta = z.number().int().min(-1_000_000_000).max(1_000_000_000).default(0);
const adjustSchema = z
  .object({ images: delta, tokens: delta, note: z.string().trim().min(3).max(200) })
  .refine((b) => b.images || b.tokens, { message: "Isi jumlah gambar atau token yang diubah.", path: ["images"] });

r.post("/admin/users/:id/quota", ah(async (req, res) => {
  const b = parse(adjustSchema, req.body);
  const user = await findUser(req);
  await adjustQuota(user.id, b);
  await sendUser(res, user, "Kuota user diubah.");
}));

r.get("/admin/users/:id/usage", ah(async (req, res) => {
  const q = parse(s.paging, req.query);
  const { id: userId } = await findUser(req);
  await sendPage(res, q, prisma.usageLedger, { where: { userId } }, (l) => ({
    id: l.id, type: l.type, images: l.images, tokens: l.tokens, note: l.note, created_at: l.createdAt,
  }));
}));

// ---- Pemakaian AI ----
// Prompt dan hasilnya milik user, jadi tidak ikut ditampilkan.
r.get("/admin/generations", ah(async (req, res) => {
  const q = parse(
    listQuery(["queued", "processing", "succeeded", "failed", "rejected", "cancelled"]).extend({
      service: z.enum(SERVICES.map((x) => x.slug)).optional(),
      user_id: s.id.optional(),
    }),
    req.query,
  );
  const where = { status: q.status, service: q.service, userId: q.user_id, ...(q.q ? { user: { email: { contains: q.q } } } : {}) };
  const include = { user: true, _count: { select: { assets: true } } };
  await sendPage(res, q, prisma.generation, { where, include }, (g) => ({
    id: g.id,
    user: userOf(g.user),
    service: g.service,
    type: g.type,
    status: g.status,
    results: g._count.assets,
    images_reserved: g.imagesReserved,
    total_tokens: g.totalTokens,
    error: g.error,
    created_at: g.createdAt,
    finished_at: g.finishedAt,
  }));
}));

export default r;

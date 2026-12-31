import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { ah, notFound, badRequest, HttpError } from "../lib/errors.js";
import { idParam, listQuery, notEmpty, parse, s } from "../lib/validate.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";
import { publicUser, publicOrder } from "../lib/serialize.js";
import { getSettings, updateSettings, settingsSchema } from "../services/settings.js";
import { fulfillOrder } from "../services/orders.js";
import planRoutes from "./adminPlans.js";
import supportRoutes from "./adminSupport.js";

const r = Router();
r.use("/admin", requireAuth, requireAdmin);
r.use(planRoutes);
r.use(supportRoutes);

// ---- Statistik ----
r.get(
  "/admin/stats",
  ah(async (_req, res) => {
    const [users, active, paid, revenue, pending, planPaid, planPending, generations] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { status: "active" } }),
      prisma.order.count({ where: { status: "paid" } }),
      prisma.order.aggregate({ where: { status: "paid" }, _sum: { total: true } }),
      prisma.order.count({ where: { status: "pending" } }),
      prisma.planOrder.aggregate({ where: { status: "paid" }, _count: true, _sum: { total: true } }),
      prisma.planOrder.count({ where: { status: "pending" } }),
      prisma.generation.count({ where: { status: "succeeded" } }),
    ]);
    res.json({
      users,
      active_users: active,
      paid_orders: paid,
      pending_orders: pending,
      revenue: revenue._sum.total || 0,
      plan_paid_orders: planPaid._count,
      plan_pending_orders: planPending,
      plan_revenue: planPaid._sum.total || 0,
      generations,
    });
  }),
);

// ---- User ----
r.get(
  "/admin/users",
  ah(async (req, res) => {
    const q = parse(listQuery(["inactive", "active", "suspended"]), req.query);
    const where = {
      ...(q.q ? { OR: [{ email: { contains: q.q } }, { name: { contains: q.q } }] } : {}),
      ...(q.status ? { status: q.status } : {}),
    };
    const [total, rows] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({ where, orderBy: { createdAt: "desc" }, skip: (q.page - 1) * q.per_page, take: q.per_page }),
    ]);
    res.json({ data: rows.map(publicUser), meta: { page: q.page, per_page: q.per_page, total } });
  }),
);

r.patch(
  "/admin/users/:id",
  ah(async (req, res) => {
    const { id } = parse(idParam, req.params);
    const b = parse(
      notEmpty(z.object({ status: z.enum(["inactive", "active", "suspended"]).optional(), role: z.enum(["user", "admin"]).optional() })),
      req.body,
    );
    if (id === req.user.id && (b.role === "user" || (b.status && b.status !== "active"))) {
      throw badRequest("Tidak bisa menurunkan role atau menonaktifkan akun sendiri.");
    }
    const current = await prisma.user.findUnique({ where: { id } });
    if (!current) throw notFound("User tidak ditemukan.");

    if (b.status === "inactive" && current.emailVerifiedAt) {
      throw badRequest("Email user ini sudah diverifikasi. Gunakan blokir untuk menutup aksesnya.");
    }

    // Diaktifkan admin = emailnya dianggap terverifikasi.
    const now = new Date();
    const activation = { activatedAt: current.activatedAt ?? now, emailVerifiedAt: current.emailVerifiedAt ?? now };
    const user = await prisma.user.update({ where: { id }, data: { ...b, ...(b.status === "active" ? activation : {}) } });
    if (b.status === "suspended") {
      await prisma.accessToken.deleteMany({ where: { userId: id } });
      await prisma.session.deleteMany({ where: { userId: id } });
    }
    res.json({ message: "User diperbarui.", user: publicUser(user) });
  }),
);

// ---- Order ----
r.get(
  "/admin/orders",
  ah(async (req, res) => {
    const q = parse(listQuery(["pending", "paid", "failed", "expired", "refunded"]), req.query);
    const where = {
      ...(q.q ? { OR: [{ orderCode: { contains: q.q } }, { user: { email: { contains: q.q } } }] } : {}),
      ...(q.status ? { status: q.status } : {}),
    };
    const [total, rows] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where,
        include: { product: true, user: true },
        orderBy: { createdAt: "desc" },
        skip: (q.page - 1) * q.per_page,
        take: q.per_page,
      }),
    ]);
    res.json({
      data: rows.map((o) => ({ ...publicOrder(o), user: { id: o.user.id, name: o.user.name, email: o.user.email } })),
      meta: { page: q.page, per_page: q.per_page, total },
    });
  }),
);

// Tandai lunas manual (mis. transfer langsung). Tercatat payment_type "manual".
r.post(
  "/admin/orders/:code/mark-paid",
  ah(async (req, res) => {
    const { code } = parse(z.object({ code: s.orderCode }), req.params);
    const order = await prisma.order.findUnique({ where: { orderCode: code } });
    if (!order) throw notFound("Order tidak ditemukan.");
    if (order.status === "paid") throw new HttpError(409, "Order sudah lunas.");
    if (order.status === "refunded") throw new HttpError(409, "Order sudah di-refund, tidak bisa ditandai lunas.");
    await fulfillOrder(order.id, { paymentType: "manual" });
    res.json({ message: "Order ditandai lunas." });
  }),
);

// ---- Produk ----
const productBase = z.object({
  code: s.code.transform((v) => v.toLowerCase()),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(2000).optional().nullable(),
  price: s.money.min(1000, "Harga minimal Rp1.000."),
  strike_price: s.money.optional().nullable(),
  is_active: z.boolean().optional(),
});
const strikeAbovePrice = (b) => b.strike_price == null || b.price === undefined || b.strike_price > b.price;
const strikeMsg = { message: "Harga coret harus lebih besar dari harga.", path: ["strike_price"] };

const productData = (b) => ({
  code: b.code,
  name: b.name,
  description: b.description,
  price: b.price,
  strikePrice: b.strike_price,
  isActive: b.is_active,
});

r.get("/admin/products", ah(async (_req, res) => res.json({ data: await prisma.product.findMany({ orderBy: { id: "asc" } }) })));

r.post(
  "/admin/products",
  ah(async (req, res) => {
    const b = parse(productBase.refine(strikeAbovePrice, strikeMsg), req.body);
    res.status(201).json(await prisma.product.create({ data: productData(b) }));
  }),
);

r.patch(
  "/admin/products/:id",
  ah(async (req, res) => {
    const { id } = parse(idParam, req.params);
    const b = parse(notEmpty(productBase.partial()), req.body);
    const current = await prisma.product.findUnique({ where: { id } });
    if (!current) throw notFound("Produk tidak ditemukan.");
    // Bandingkan harga coret dengan harga gabungan (lama + baru)
    const merged = { price: b.price ?? current.price, strike_price: b.strike_price === undefined ? current.strikePrice : b.strike_price };
    if (!strikeAbovePrice(merged)) throw badRequest(strikeMsg.message);
    res.json(await prisma.product.update({ where: { id }, data: productData(b) }));
  }),
);

// ---- Voucher ----
const voucherBase = z.object({
  code: s.code.min(3).transform((v) => v.toUpperCase()),
  type: z.enum(["percent", "fixed"]),
  value: z.number().int().min(1).max(1_000_000_000),
  quota: z.number().int().min(1).max(1_000_000).optional().nullable(),
  starts_at: z.coerce.date().optional().nullable(),
  ends_at: z.coerce.date().optional().nullable(),
  is_active: z.boolean().optional(),
});

function checkVoucher(v) {
  if (v.type === "percent" && v.value > 100) throw badRequest("Diskon persen maksimal 100.");
  if (v.starts_at && v.ends_at && v.ends_at <= v.starts_at) throw badRequest("Tanggal berakhir harus setelah tanggal mulai.");
}

const voucherData = (b) => ({
  code: b.code,
  type: b.type,
  value: b.value,
  quota: b.quota,
  startsAt: b.starts_at,
  endsAt: b.ends_at,
  isActive: b.is_active,
});

r.get("/admin/vouchers", ah(async (_req, res) => res.json({ data: await prisma.voucher.findMany({ orderBy: { id: "desc" } }) })));

r.post(
  "/admin/vouchers",
  ah(async (req, res) => {
    const b = parse(voucherBase, req.body);
    checkVoucher(b);
    res.status(201).json(await prisma.voucher.create({ data: voucherData(b) }));
  }),
);

r.patch(
  "/admin/vouchers/:id",
  ah(async (req, res) => {
    const { id } = parse(idParam, req.params);
    const b = parse(notEmpty(voucherBase.partial()), req.body);
    const current = await prisma.voucher.findUnique({ where: { id } });
    if (!current) throw notFound("Voucher tidak ditemukan.");
    checkVoucher({
      type: b.type ?? current.type,
      value: b.value ?? current.value,
      starts_at: b.starts_at === undefined ? current.startsAt : b.starts_at,
      ends_at: b.ends_at === undefined ? current.endsAt : b.ends_at,
    });
    if (b.quota != null && b.quota < current.used) throw badRequest(`Kuota tidak boleh lebih kecil dari yang sudah terpakai (${current.used}).`);
    res.json(await prisma.voucher.update({ where: { id }, data: voucherData(b) }));
  }),
);

// ---- Komisi affiliate ----
const COMMISSION_FLOW = {
  pending: ["approved", "cancelled"],
  approved: ["paid", "cancelled"],
  paid: [],
  cancelled: [],
};

r.get(
  "/admin/commissions",
  ah(async (req, res) => {
    const q = parse(listQuery(["pending", "approved", "paid", "cancelled"]), req.query);
    const where = { status: q.status };
    const total = await prisma.affiliateCommission.count({ where });
    const rows = await prisma.affiliateCommission.findMany({
      where,
      include: {
        affiliate: { include: { user: { select: { name: true, email: true } } } },
        order: { select: { orderCode: true } }, // order lama
        planOrder: { select: { orderCode: true, planName: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (q.page - 1) * q.per_page,
      take: q.per_page,
    });
    res.json({ data: rows, meta: { page: q.page, per_page: q.per_page, total } });
  }),
);

r.patch(
  "/admin/commissions/:id",
  ah(async (req, res) => {
    const { id } = parse(idParam, req.params);
    const b = parse(z.object({ status: z.enum(["pending", "approved", "paid", "cancelled"]) }), req.body);
    const current = await prisma.affiliateCommission.findUnique({ where: { id } });
    if (!current) throw notFound("Komisi tidak ditemukan.");
    if (!COMMISSION_FLOW[current.status].includes(b.status)) {
      throw badRequest(`Status komisi tidak bisa diubah dari ${current.status} ke ${b.status}.`);
    }
    res.json(await prisma.affiliateCommission.update({ where: { id }, data: b }));
  }),
);

// ---- Pengaturan ----
r.get("/admin/settings", ah(async (_req, res) => res.json(await getSettings())));
r.put(
  "/admin/settings",
  ah(async (req, res) => {
    const b = parse(notEmpty(settingsSchema), req.body);
    res.json(await updateSettings(b));
  }),
);

export default r;

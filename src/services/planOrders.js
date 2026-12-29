import { prisma } from "../lib/prisma.js";
import { badRequest, HttpError, notFound } from "../lib/errors.js";
import { cancelTransaction, createSnapTransaction, getTransactionStatus, mapStatus } from "../lib/midtrans.js";
import { mails } from "../lib/mailer.js";
import { config } from "../config.js";
import { addPlanCommission, cancelPlanCommission } from "./affiliates.js";
import { notify } from "./notifications.js";
import { newOrderCode } from "./orders.js";
import { dropToFree, grantPlan, lockUser } from "./subscriptions.js";
import { assertPayable, assertUsable, countVoucherUse, discountOf, normalizeCode } from "./vouchers.js";

const HOUR = 60 * 60 * 1000;

const ORDER_TTL = 24 * HOUR; // sama dengan masa berlaku tagihan Midtrans
const alive = () => ({ status: "pending", createdAt: { gt: new Date(Date.now() - ORDER_TTL) } });

// Satu voucher hanya sekali per akun. Order yang masih menunggu ikut memakai kuota,
// supaya diskon tidak diberikan ke lebih banyak orang daripada kuotanya.
async function checkVoucher(db, userId, voucher) {
  assertUsable(voucher);
  const own = await db.planOrder.findFirst({
    where: { userId, voucherId: voucher.id, OR: [{ status: { in: ["paid", "refunded"] } }, alive()] },
    orderBy: { status: "desc" },
  });
  if (own?.status === "pending") {
    throw badRequest(`Voucher ini masih dipakai di order ${own.orderCode}. Bayar atau batalkan order itu dulu.`);
  }
  if (own) throw badRequest("Voucher ini sudah pernah kamu pakai.");
  if (voucher.quota === null) return;
  const waiting = await db.planOrder.count({ where: { voucherId: voucher.id, ...alive() } });
  if (voucher.used + waiting >= voucher.quota) throw badRequest("Kode voucher tidak valid atau sudah habis.");
}

// Harga plan setelah voucher. `pending` = order lama yang masih bisa dilanjutkan dengan harga yang sama.
export async function quotePlan(userId, slug, voucherCode, db = prisma) {
  const plan = await db.plan.findFirst({ where: { slug, isActive: true, price: { gt: 0 } } });
  if (!plan) throw notFound("Plan tidak ditemukan.");
  const voucher = voucherCode ? await db.voucher.findUnique({ where: { code: normalizeCode(voucherCode) } }) : null;
  if (voucherCode && !voucher) assertUsable(voucher);
  const subtotal = plan.price;
  const discount = voucher ? discountOf(voucher, subtotal) : 0;
  const total = subtotal - discount;

  const pending = await db.planOrder.findFirst({
    where: {
      userId, planId: plan.id, voucherId: voucher?.id ?? null, subtotal, total, status: "pending",
      snapToken: { not: null }, createdAt: { gt: new Date(Date.now() - 20 * HOUR) },
    },
    orderBy: { id: "desc" },
  });
  if (!pending) {
    if (voucher) await checkVoucher(db, userId, voucher);
    assertPayable(total);
  }
  return { plan, voucher, subtotal, discount, total, pending };
}

export async function checkoutPlan(user, slug, voucherCode) {
  const { order, plan } = await prisma.$transaction(
    async (tx) => {
      await lockUser(tx, user.id);
      // Pemakai voucher yang sama bergantian, supaya kuotanya tidak terlewati.
      if (voucherCode) await tx.$queryRaw`SELECT id FROM vouchers WHERE code = ${normalizeCode(voucherCode)} FOR UPDATE`;
      const { plan, voucher, subtotal, discount, total, pending } = await quotePlan(user.id, slug, voucherCode, tx);
      // Klik ulang memakai order yang masih menunggu, bukan membuat tagihan baru.
      if (pending) return { order: pending, plan };
      const order = await tx.planOrder.create({
        data: {
          orderCode: newOrderCode(), userId: user.id, planId: plan.id, planName: plan.name,
          voucherId: voucher?.id, voucherCode: voucher?.code, subtotal, discount, total,
        },
      });
      return { order, plan };
    },
    { isolationLevel: "ReadCommitted" }, // order yang baru dibuat orang lain harus ikut terhitung
  );
  if (order.snapToken) return order;

  // Voucher 100%: tidak perlu ke Midtrans.
  if (order.total === 0) {
    await settle(order, { paymentType: "voucher" });
    return prisma.planOrder.findUnique({ where: { id: order.id } });
  }

  try {
    const snap = await createSnapTransaction({
      transaction_details: { order_id: order.orderCode, gross_amount: order.total },
      item_details: [
        { id: plan.slug, price: order.subtotal, quantity: 1, name: `Plan ${plan.name}`.slice(0, 50) },
        ...(order.discount ? [{ id: "DISKON", price: -order.discount, quantity: 1, name: `Voucher ${order.voucherCode}` }] : []),
      ],
      customer_details: { first_name: user.name, email: user.email, phone: user.phone || undefined },
      callbacks: { finish: `${config.frontendUrl}/payment/finish` }, // Midtrans menambahkan ?order_id=
      expiry: { unit: "hours", duration: 24 },
    });
    return await prisma.planOrder.update({
      where: { id: order.id },
      data: { snapToken: snap.token, snapRedirectUrl: snap.redirect_url },
    });
  } catch (e) {
    await prisma.planOrder.update({ where: { id: order.id }, data: { status: "failed" } });
    throw e;
  }
}

// Lunas: aktifkan plan + terbitkan invoice. Aman dipanggil berkali-kali.
// Order yang sudah dibatalkan tetap diproses, karena uangnya sudah diterima.
async function settle(order, extra) {
  const paid = await prisma.$transaction(async (tx) => {
    await lockUser(tx, order.userId);
    const { count } = await tx.planOrder.updateMany({
      where: { id: order.id, status: { notIn: ["paid", "refunded"] } },
      data: { status: "paid", paidAt: new Date(), ...extra },
    });
    if (!count) return null;
    const row = await tx.planOrder.findUnique({ where: { id: order.id }, include: { user: true, plan: true } });
    await grantPlan(tx, row.userId, row.plan, row.id);
    if (row.voucherId) await countVoucherUse(tx, row.voucherId);
    await addPlanCommission(tx, row, row.user);
    await tx.invoice.create({
      data: { planOrderId: row.id, buyerName: row.user.name, buyerEmail: row.user.email, issuedAt: row.paidAt },
    });
    await notify(tx, row.userId, "payment", "Pembayaran diterima", `Plan ${row.planName} sudah aktif.`);
    return row;
  });
  if (paid) mails.paid(paid.user, paid, { name: `Plan ${paid.planName}` });
}

// Lunas di luar Midtrans, ditandai oleh admin.
export async function markPlanOrderPaid(orderCode) {
  const order = await prisma.planOrder.findUnique({ where: { orderCode } });
  if (!order) throw notFound("Order tidak ditemukan.");
  if (order.status === "paid") throw new HttpError(409, "Order sudah lunas.");
  if (order.status === "refunded") throw new HttpError(409, "Order sudah di-refund, tidak bisa ditandai lunas.");
  await settle(order, { paymentType: "manual" });
  // Tutup tagihannya supaya user tidak membayar dua kali.
  if (order.status === "pending" && order.snapToken) {
    await cancelTransaction(orderCode).catch((e) => console.warn("[payment] batal di Midtrans gagal:", e.message));
  }
}

async function refund(order) {
  await prisma.$transaction(async (tx) => {
    await lockUser(tx, order.userId);
    const { count } = await tx.planOrder.updateMany({ where: { id: order.id, status: "paid" }, data: { status: "refunded" } });
    if (!count) return;
    await cancelPlanCommission(tx, order.id);
    const sub = await tx.subscription.findUnique({ where: { userId: order.userId }, include: { plan: true } });
    if (sub?.planOrderId === order.id) await dropToFree(tx, sub, "Pembayaran dikembalikan");
    await notify(tx, order.userId, "payment", "Pembayaran dikembalikan", `Pembayaran Plan ${order.planName} sudah dikembalikan.`);
  });
}

// `data` harus dari sumber terpercaya (API status Midtrans / notifikasi yang signature-nya valid).
export async function applyPlanOrderStatus(order, data) {
  if (data?.order_id !== order.orderCode) return order.status;
  if (data.gross_amount !== undefined && Math.round(parseFloat(data.gross_amount)) !== order.total) {
    console.warn(`[payment] nominal tidak cocok ${order.orderCode}: ${data.gross_amount} vs ${order.total}`);
    return order.status;
  }
  const next = mapStatus(data.transaction_status, data.fraud_status);
  const extra = {
    paymentType: data.payment_type ?? order.paymentType,
    transactionId: data.transaction_id ?? order.transactionId,
  };
  if (next === "paid") await settle(order, extra);
  else if (next === "refunded") await refund(order);
  else if (next === "failed" || next === "expired") {
    await prisma.planOrder.updateMany({ where: { id: order.id, status: "pending" }, data: { status: next, ...extra } });
  }
  return (await prisma.planOrder.findUnique({ where: { id: order.id } })).status;
}

export async function findPlanOrder(userId, orderCode) {
  const order = await prisma.planOrder.findFirst({ where: { orderCode, userId }, include: { plan: true } });
  if (!order) throw notFound("Order tidak ditemukan.");
  return order;
}

// Order pending dicocokkan langsung ke Midtrans, untuk webhook yang terlambat atau tidak masuk.
export async function syncPlanOrder(userId, orderCode) {
  const order = await findPlanOrder(userId, orderCode);
  if (order.status !== "pending" || !order.snapToken || !config.midtrans.serverKey) return order;
  try {
    const data = await getTransactionStatus(orderCode);
    if (!data?.transaction_status) return order;
    await applyPlanOrderStatus(order, data);
  } catch (e) {
    console.warn("[payment] sinkron status gagal:", e.message);
    return order;
  }
  return findPlanOrder(userId, orderCode);
}

export async function cancelPlanOrder(userId, orderCode) {
  const order = await syncPlanOrder(userId, orderCode);
  const { count } = await prisma.planOrder.updateMany({ where: { id: order.id, status: "pending" }, data: { status: "cancelled" } });
  if (!count) throw new HttpError(409, "Order ini sudah selesai.");
  // Kalau gagal, pembayaran yang terlanjur masuk tetap diproses lewat webhook.
  await cancelTransaction(orderCode).catch((e) => console.warn("[payment] batal di Midtrans gagal:", e.message));
  return findPlanOrder(userId, orderCode);
}

export const publicPlanOrder = (o) => ({
  id: o.id,
  order_number: o.orderCode,
  plan: { slug: o.plan.slug, name: o.planName },
  subtotal: o.subtotal,
  discount: o.discount,
  voucher_code: o.voucherCode,
  amount: o.total,
  tax: 0,
  total: o.total,
  status: o.status,
  payment_type: o.paymentType,
  created_at: o.createdAt,
  paid_at: o.paidAt,
  expired_at: new Date(o.createdAt.getTime() + ORDER_TTL),
});

// INV/2026/12/00012, dari tanggal terbit (WIB) dan nomor urut invoice.
export function publicInvoice(inv) {
  const o = inv.planOrder;
  const [year, month] = new Date(inv.issuedAt.getTime() + 7 * HOUR).toISOString().split("-");
  return {
    id: inv.id,
    invoice_number: `INV/${year}/${month}/${String(inv.id).padStart(5, "0")}`,
    order_number: o.orderCode,
    buyer: { name: inv.buyerName, email: inv.buyerEmail },
    items: [{ name: `Plan ${o.planName}`, quantity: 1, price: o.subtotal }],
    subtotal: o.subtotal,
    discount: o.discount,
    voucher_code: o.voucherCode,
    tax: 0,
    total: o.total,
    status: o.status,
    payment_type: o.paymentType,
    issued_at: inv.issuedAt,
    paid_at: o.paidAt,
  };
}

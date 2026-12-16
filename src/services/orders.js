import { prisma } from "../lib/prisma.js";
import { randomBytes } from "node:crypto";
import { badRequest, notFound } from "../lib/errors.js";
import { mapStatus } from "../lib/midtrans.js";
import { mails } from "../lib/mailer.js";

export function newOrderCode() {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  return `DNM-${ymd}-${randomBytes(4).toString("hex").toUpperCase()}`;
}

// Cek voucher dan hitung potongan. Harga SELALU dari DB, tidak dari frontend.
export async function priceFor(product, voucherCode) {
  let voucher = null;
  let discount = 0;
  if (voucherCode) {
    voucher = await prisma.voucher.findUnique({ where: { code: voucherCode.trim().toUpperCase() } });
    const now = new Date();
    if (
      !voucher ||
      !voucher.isActive ||
      (voucher.startsAt && voucher.startsAt > now) ||
      (voucher.endsAt && voucher.endsAt < now) ||
      (voucher.quota !== null && voucher.used >= voucher.quota)
    ) {
      throw badRequest("Kode voucher tidak valid atau sudah habis.");
    }
    discount = voucher.type === "percent" ? Math.floor((product.price * voucher.value) / 100) : voucher.value;
    discount = Math.min(discount, product.price);
  }
  return { voucher, subtotal: product.price, discount, total: product.price - discount };
}

// Tandai order lunas + aktifkan akun + catat komisi. Aman dipanggil berkali-kali (idempoten).
export async function fulfillOrder(orderId, extra = {}) {
  const result = await prisma.$transaction(async (tx) => {
    const changed = await tx.order.updateMany({
      where: { id: orderId, status: { not: "paid" } },
      data: { status: "paid", paidAt: new Date(), ...extra },
    });
    if (changed.count === 0) return null; // sudah paid sebelumnya

    const order = await tx.order.findUnique({ where: { id: orderId }, include: { user: true, product: true, affiliate: true } });
    await tx.user.update({
      where: { id: order.userId },
      data: { status: "active", activatedAt: order.user.activatedAt ?? new Date() },
    });
    if (order.voucherId) {
      // Increment kuota secara atomik di level DB: `used` tidak akan pernah melewati `quota`
      // walau banyak pembayaran masuk bersamaan (cegah over-redemption voucher saat balapan).
      await tx.$executeRaw`UPDATE vouchers SET used = used + 1 WHERE id = ${order.voucherId} AND (quota IS NULL OR used < quota)`;
    }
    if (order.affiliate && order.affiliate.userId !== order.userId) {
      await tx.affiliateCommission.upsert({
        where: { orderId: order.id },
        create: { affiliateId: order.affiliate.id, orderId: order.id, amount: order.affiliate.commissionAmount },
        update: {},
      });
    }
    return order;
  });
  if (result) mails.paid(result.user, result, result.product);
  return result;
}

// Terapkan status transaksi dari Midtrans ke order kita.
// `data` harus berasal dari sumber terpercaya (notifikasi yang signature-nya valid / API status Midtrans).
export async function applyMidtransStatus(order, data) {
  if (!data || data.order_id !== order.orderCode) return order.status;

  if (data.gross_amount !== undefined && Math.round(parseFloat(data.gross_amount)) !== order.total) {
    console.warn(`[payment] nominal tidak cocok ${order.orderCode}: ${data.gross_amount} vs ${order.total}`);
    return order.status;
  }

  const next = mapStatus(data.transaction_status, data.fraud_status);
  const extra = {
    paymentType: data.payment_type ?? order.paymentType,
    transactionId: data.transaction_id ?? order.transactionId,
  };

  if (next === "paid") {
    await fulfillOrder(order.id, extra);
    return "paid";
  }
  if ((next === "failed" || next === "expired") && order.status === "pending") {
    await prisma.order.update({ where: { id: order.id }, data: { status: next, ...extra } });
    return next;
  }
  if (next === "refunded" && order.status === "paid") {
    await prisma.$transaction(async (tx) => {
      await tx.order.update({ where: { id: order.id }, data: { status: "refunded" } });
      await tx.affiliateCommission.updateMany({ where: { orderId: order.id }, data: { status: "cancelled" } });
      const otherPaid = await tx.order.count({ where: { userId: order.userId, status: "paid" } });
      if (otherPaid === 0) await tx.user.update({ where: { id: order.userId }, data: { status: "inactive" } });
    });
    return "refunded";
  }
  return order.status;
}

export async function findOwnOrder(userId, orderCode) {
  const order = await prisma.order.findFirst({ where: { orderCode, userId }, include: { product: true } });
  if (!order) throw notFound("Order tidak ditemukan.");
  return order;
}

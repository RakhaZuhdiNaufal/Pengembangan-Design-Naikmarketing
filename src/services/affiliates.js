import { prisma } from "../lib/prisma.js";
import { badRequest } from "../lib/errors.js";

// Pemilik kode referral yang diisi saat daftar. Kosong = tanpa perujuk.
export async function findReferrer(code) {
  if (!code) return null;
  const affiliate = await prisma.affiliate.findUnique({ where: { code: code.toUpperCase() } });
  if (!affiliate) {
    const message = "Kode referral tidak ditemukan.";
    throw badRequest(message, { errors: [{ field: "ref", message }] });
  }
  return affiliate;
}

// Komisi order plan: hanya untuk pembelian berbayar pertama user, dan bukan dari kode miliknya sendiri.
// Order yang sudah di-refund tetap dihitung sebagai pembelian pertama. Dipanggil saat baris user terkunci.
export async function addPlanCommission(tx, order, user) {
  if (!user.referredById || order.total === 0) return;
  const affiliate = await tx.affiliate.findUnique({ where: { id: user.referredById } });
  if (!affiliate || affiliate.userId === user.id) return;
  const before = { userId: user.id, paidAt: { not: null }, total: { gt: 0 } };
  if (await tx.planOrder.count({ where: { ...before, id: { not: order.id } } })) return;
  if (await tx.order.count({ where: before })) return;
  await tx.affiliateCommission.create({
    data: { affiliateId: affiliate.id, planOrderId: order.id, amount: affiliate.commissionAmount },
  });
}

export const cancelPlanCommission = (tx, planOrderId) =>
  tx.affiliateCommission.updateMany({ where: { planOrderId }, data: { status: "cancelled" } });

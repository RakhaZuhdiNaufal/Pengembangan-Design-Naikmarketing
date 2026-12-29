import { badRequest } from "../lib/errors.js";

export const MIN_PAYMENT = 1000; // nominal minimum transaksi yang kita izinkan

export const normalizeCode = (code) => code.trim().toUpperCase();

export function discountOf(voucher, price) {
  const discount = voucher.type === "percent" ? Math.floor((price * voucher.value) / 100) : voucher.value;
  return Math.min(discount, price);
}

export function assertUsable(voucher) {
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
}

export function assertPayable(total) {
  if (total > 0 && total < MIN_PAYMENT) throw badRequest(`Total pembayaran minimal Rp${MIN_PAYMENT.toLocaleString("id-ID")}.`);
}

// Dihitung saat lunas, atomik di level DB: `used` tidak pernah melewati `quota`.
export const countVoucherUse = (tx, id) =>
  tx.$executeRaw`UPDATE vouchers SET used = used + 1 WHERE id = ${id} AND (quota IS NULL OR used < quota)`;

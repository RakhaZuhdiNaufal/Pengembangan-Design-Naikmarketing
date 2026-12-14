// Label status (bahasa Indonesia) + warna badge, sesuai enum di prisma/schema.prisma backend
const map = (entries) => Object.fromEntries(entries.map(([k, label, tone]) => [k, { label, tone }]));

export const USER_STATUS = map([
  ["inactive", "Belum bayar", "warn"],
  ["active", "Aktif", "ok"],
  ["suspended", "Diblokir", "bad"],
]);

export const ROLE = map([
  ["user", "User", "neutral"],
  ["admin", "Admin", "info"],
]);

export const ORDER_STATUS = map([
  ["pending", "Pending", "warn"],
  ["paid", "Lunas", "ok"],
  ["failed", "Gagal", "bad"],
  ["expired", "Kedaluwarsa", "neutral"],
  ["refunded", "Refund", "info"],
]);

export const COMMISSION_STATUS = map([
  ["pending", "Menunggu", "warn"],
  ["approved", "Disetujui", "info"],
  ["paid", "Dibayar", "ok"],
  ["cancelled", "Dibatalkan", "neutral"],
]);

// Alur status komisi yang diizinkan backend (COMMISSION_FLOW di routes/admin.js)
export const COMMISSION_FLOW = {
  pending: ["approved", "cancelled"],
  approved: ["paid", "cancelled"],
  paid: [],
  cancelled: [],
};

export const VOUCHER_TYPE = { percent: "Persen", fixed: "Potongan tetap" };

export const PAYMENT_TYPE = {
  manual: "Manual (admin)",
  qris: "QRIS",
  gopay: "GoPay",
  shopeepay: "ShopeePay",
  bank_transfer: "Transfer bank",
  echannel: "Mandiri Bill",
  credit_card: "Kartu kredit",
  cstore: "Gerai retail",
};

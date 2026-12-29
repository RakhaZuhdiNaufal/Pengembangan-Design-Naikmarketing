// Label status (bahasa Indonesia) + warna badge, sesuai enum di prisma/schema.prisma backend
const map = (entries) => Object.fromEntries(entries.map(([k, label, tone]) => [k, { label, tone }]));

// Status akun, tidak terkait pembayaran: inactive = email belum diverifikasi
export const USER_STATUS = map([
  ["inactive", "Belum verifikasi", "warn"],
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
  ["cancelled", "Dibatalkan", "neutral"],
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
  voucher: "Voucher 100%",
  qris: "QRIS",
  gopay: "GoPay",
  shopeepay: "ShopeePay",
  bank_transfer: "Transfer bank",
  echannel: "Mandiri Bill",
  credit_card: "Kartu kredit",
  cstore: "Gerai retail",
};
export const paymentLabel = (type) => (type ? PAYMENT_TYPE[type] ?? type : "-");

export const SUBSCRIPTION_STATUS = map([
  ["active", "Aktif", "ok"],
  ["grace", "Masa tenggang", "warn"],
]);

export const LEDGER_TYPE = map([
  ["plan_grant", "Jatah plan", "ok"],
  ["reserve", "Dipakai", "neutral"],
  ["settle", "Penyesuaian", "neutral"],
  ["release", "Dikembalikan", "info"],
  ["admin_adjust", "Diubah admin", "warn"],
  ["expire", "Hangus", "bad"],
]);

export const GENERATION_STATUS = map([
  ["queued", "Antre", "neutral"],
  ["processing", "Diproses", "info"],
  ["succeeded", "Berhasil", "ok"],
  ["failed", "Gagal", "bad"],
  ["rejected", "Ditolak filter", "warn"],
  ["cancelled", "Dibatalkan", "neutral"],
]);
export const GENERATION_TYPE = { image: "Gambar", image_edit: "Edit foto", text: "Teks" };

// Sama dengan SERVICES di backend (services/catalog.js)
export const SERVICE = {
  generate: "Generate Gambar",
  banner: "Design Feeds",
  carousel: "Carousel Feeds",
  gridfeed: "9 Feed Konsisten",
  thumbnail: "Youtube Thumbnail",
  typography: "Ads Typography",
  copywriting: "Copy Writing",
  facecard: "Face Card Analysis",
  menufb: "Menu F&B",
  logoaffiliate: "Logo",
  tryonaffiliate: "Try-On Produk Affiliate",
  reviewaffiliate: "Review Produk Affiliate",
  storyboardaffiliate: "Storyboard Affiliate",
};
export const QUALITY = { low: "Rendah", medium: "Sedang", high: "Tinggi" };
export const SIZE = { "1024x1024": "Persegi (1024x1024)", "1024x1536": "Potret (1024x1536)", "1536x1024": "Lanskap (1536x1024)" };

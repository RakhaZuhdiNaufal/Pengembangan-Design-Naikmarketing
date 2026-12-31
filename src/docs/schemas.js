// Bentuk data di request dan response. Contohnya di examples.js.
import { SERVICES } from "../services/catalog.js";
import { bool, constant, date, int, list, nullable, obj, oneOf, ref, SMTP_CODES, str } from "./helpers.js";

export const SERVICE_SLUGS = SERVICES.map((s) => s.slug);
export const QUALITIES = ["low", "medium", "high"];
export const SIZES = ["1024x1024", "1024x1536", "1536x1024"];
export const ORDER_STATUS = ["pending", "paid", "failed", "expired", "refunded"];
export const PLAN_ORDER_STATUS = ["pending", "paid", "failed", "expired", "cancelled", "refunded"];
export const GENERATION_STATUS = ["queued", "processing", "succeeded", "failed", "rejected", "cancelled"];
export const COMMISSION_STATUS = ["pending", "approved", "paid", "cancelled"];
export const USER_STATUS = ["inactive", "active", "suspended"];

const userStatus = oneOf(USER_STATUS, "`inactive` = email belum diverifikasi, `active` = sudah, `suspended` = diblokir admin.");
const role = oneOf(["user", "admin"]);
const rupiah = (text) => int(`${text} (rupiah).`);
const freeObject = (description) => ({ type: "object", description, additionalProperties: true });
const errorItem = obj({ field: nullable(str("Nama field, `null` kalau berlaku untuk seluruh isian.")), message: str() });

// Aturan input yang dipakai berulang (src/lib/validate.js).
export const input = {
  name: str("Huruf, angka, spasi, titik, apostrof, dan tanda hubung.", { minLength: 2, maxLength: 100 }),
  email: str("Disimpan dalam huruf kecil.", { format: "email", maxLength: 191 }),
  phone: str("Nomor HP Indonesia: 08…, 628…, atau +628…. Boleh kosong.", { examples: ["081234567890"] }),
  password: str("Harus berisi huruf dan angka, dan tidak sama dengan email.", { minLength: 8, maxLength: 72, format: "password" }),
  passwordInput: str(null, { minLength: 1, maxLength: 200, format: "password" }),
  code: (text) => str(text, { minLength: 1, maxLength: 30, pattern: "^[A-Za-z0-9_-]+$" }),
  otp: str("6 angka dari email.", { pattern: "^\\d{6}$" }),
  resetToken: str("Token dari link reset di email.", { pattern: "^[a-f0-9]{64}$" }),
  color: str("Kode hex.", { pattern: "^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$" }),
  money: int("Rupiah.", { minimum: 0, maximum: 1_000_000_000 }),
};

const count = int(null, { minimum: 0, maximum: 1_000_000_000 });
export const messageInput = obj({ body: str("Spasi di awal dan akhir dibuang. Tidak boleh kosong.", { minLength: 1, maxLength: 1000 }) });
export const planInput = {
  slug: input.code("Pengenal plan, disimpan dalam huruf kecil. Tidak bisa diubah setelah dibuat."),
  name: str(null, { minLength: 2, maxLength: 60 }),
  description: str(null, { maxLength: 255 }),
  badge: nullable(str("Label kecil di kartu harga.", { maxLength: 40 })),
  price: { ...input.money, description: "Rupiah. Minimal 1000, kecuali plan `free` yang harus 0." },
  strike_price: nullable({ ...input.money, description: "Harga coret, harus lebih besar dari harga." }),
  billing_period: oneOf(["monthly", "yearly"]),
  image_quota: count,
  token_quota: count,
  daily_image_limit: count,
  max_images_per_request: int(null, { minimum: 1, maximum: 4 }),
  max_output_tokens: int(null, { minimum: 100, maximum: 16_000 }),
  allowed_qualities: list(oneOf(QUALITIES), { minItems: 1 }),
  allowed_sizes: list(oneOf(SIZES), { minItems: 1 }),
  gallery_retention_days: int(null, { minimum: 1, maximum: 3650 }),
  services: list(oneOf(SERVICE_SLUGS), { minItems: 1 }),
  is_active: bool(),
};
export const settingsInput = {
  brandName: str(null, { minLength: 2, maxLength: 60 }),
  tagline: str(null, { maxLength: 120 }),
  logoUrl: str("Path (/...) atau URL http/https, boleh kosong.", { maxLength: 500 }),
  accentColor: str("Kode hex atau kosong."),
  bgColor: str("Kode hex atau kosong."),
  chatgptUrl: str("URL atau kosong.", { maxLength: 500 }),
  gptUrl: str("URL atau kosong.", { maxLength: 500 }),
  instagramUrl: str("URL atau kosong.", { maxLength: 500 }),
  instagramHandle: str(null, { maxLength: 60 }),
  facebookUrl: str("URL atau kosong.", { maxLength: 500 }),
  facebookHandle: str(null, { maxLength: 60 }),
  showResellerTier: bool(),
  affiliatePerSignup: { ...input.money, description: "Komisi untuk affiliate yang baru bergabung (rupiah)." },
};

const plan = {
  id: int(), slug: str(), name: str(), description: str(), badge: nullable(str()),
  price: rupiah("Harga"), strike_price: nullable(rupiah("Harga coret")), billing_period: oneOf(["monthly", "yearly"]),
  image_quota: int("Jatah gambar per periode."), token_quota: int("Jatah token per periode."), daily_image_limit: int("Batas gambar per hari (WIB)."),
  max_images_per_request: int(), max_output_tokens: int(),
  allowed_qualities: list(oneOf(QUALITIES)), allowed_sizes: list(oneOf(SIZES)),
  gallery_retention_days: int(), services: list(oneOf(SERVICE_SLUGS)),
};
const planOrder = {
  id: int(), order_number: str(), plan: obj({ slug: str(), name: str("Nama plan saat dibeli.") }),
  subtotal: rupiah("Harga sebelum diskon"), discount: rupiah("Potongan voucher"), voucher_code: nullable(str()),
  amount: rupiah("Sama dengan total"), tax: int("Selalu 0."), total: rupiah("Yang dibayar"),
  status: oneOf(PLAN_ORDER_STATUS), payment_type: nullable(str("Dari Midtrans, atau `voucher` / `manual`.")),
  created_at: date(), paid_at: nullable(date()), expired_at: date("24 jam setelah order dibuat."),
};
const order = {
  order_code: str(), status: oneOf(ORDER_STATUS), product: obj({ code: str(), name: str() }),
  subtotal: rupiah("Harga sebelum diskon"), discount: rupiah("Potongan voucher"), total: rupiah("Yang dibayar"),
  payment_type: nullable(str("Dari Midtrans, atau `voucher` / `manual`.")),
  snap_token: nullable(str("Hanya ada selama order `pending`.")), redirect_url: nullable(str("Hanya ada selama order `pending`.")),
  paid_at: nullable(date()), created_at: date(),
};
const orderOptional = ["snap_token", "redirect_url"];
const userRef = obj({ id: int(), name: str(), email: str() });
const commission = {
  id: int(), affiliateId: int(), orderId: nullable(int("Order lama.")), planOrderId: nullable(int("Order plan.")),
  amount: rupiah("Komisi"), status: oneOf(COMMISSION_STATUS), createdAt: date(),
};
const quota = { images_left: int(), tokens_left: int(), daily_images_left: int("Sisa gambar hari ini (WIB).") };
const settings = Object.fromEntries(Object.entries(settingsInput).map(([k, v]) => [k, { type: v.type }]));

export const schemas = {
  // Pembungkus
  Error: obj({
    message: str("Pesan untuk pengguna, bahasa Indonesia."),
    code: str("Hanya ada kalau frontend perlu membedakan penyebabnya."),
    errors: list(errorItem, { description: "Semua field yang salah (validasi)." }),
    retry_after: int("Detik sampai boleh minta kode lagi (`OTP_COOLDOWN`)."),
    details: obj({ quota: str(), required: int(), remaining: int() }),
    detail: str("Pesan asli error 500. Tidak dikirim di production."),
  }, ["code", "errors", "retry_after", "details", "detail"]),
  ErrorV1: obj({
    success: constant(false),
    error: obj({
      code: str("Kode tetap yang bisa dipakai frontend."),
      message: str("Pesan untuk pengguna, bahasa Indonesia."),
      details: {
        description: "Daftar field yang salah (validasi), atau rincian kuota (`QUOTA_EXCEEDED`).",
        anyOf: [list(errorItem), obj({ quota: oneOf(["images", "tokens"]), required: int(), remaining: int() })],
      },
    }, ["details"]),
  }),
  Message: obj({ message: str() }),
  Ok: obj({ ok: constant(true) }),
  MetaV1: obj({ page: int(), limit: int(), total: int(), total_pages: int() }),
  Meta: obj({ page: int(), per_page: int(), total: int() }),

  // Akun
  Verification: obj({
    email_sent: bool("`true` hanya kalau server SMTP menerima emailnya."),
    error: nullable(oneOf(SMTP_CODES)),
    message: str(),
    expires_in: int("Masa berlaku kode (detik)."),
    resend_after: int("Detik sampai boleh minta kode lagi."),
  }),
  Quota: obj(quota),
  Account: obj({
    id: int(), name: str(), email: str(), role, status: userStatus, avatar_url: nullable(str("URL foto profil.")),
    email_verified_at: nullable(date()), plan: obj({ slug: str(), current_period_end: date() }), quota: ref("Quota"),
  }),
  AccessToken: obj({ access_token: str("64 karakter hex."), expires_in: int("Detik. Selalu 900 (15 menit).") }),
  Session: obj({ id: int(), user_agent: str(), ip: str(), created_at: date(), last_used_at: date(), is_current: bool("Sesi yang sedang dipakai.") }),
  User: obj({
    id: int(), name: str(), email: str(), phone: nullable(str()), role, status: userStatus,
    is_active: bool("Admin, atau status `active`."), activated_at: nullable(date()), email_verified_at: nullable(date()), created_at: date(),
  }),
  Login: obj({ access_token: str("64 karakter hex."), token_type: constant("Bearer"), expires_at: date(), user: ref("User") }),

  // /api/v1
  PublicSettings: obj({
    brand_name: str(), tagline: str(), logo_url: str(), accent_color: nullable(str()), instagram_url: str(), instagram_handle: str(),
    facebook_url: str(), facebook_handle: str(), maintenance_mode: bool("Selalu `false`."),
    midtrans_client_key: str("Kunci publik untuk Snap di browser."), midtrans_mode: oneOf(["sandbox", "production"]),
  }),
  Plan: obj(plan),
  Subscription: obj({
    id: int(), status: oneOf(["active", "grace"], "`grace` = masa tenggang 3 hari setelah periode habis."),
    started_at: date(), current_period_end: date(), grace_until: nullable(date()), plan: ref("Plan"),
  }),
  PlanOrder: obj(planOrder),
  Invoice: obj({
    id: int(), invoice_number: str(), order_number: str(), buyer: obj({ name: str(), email: str() }),
    items: list(obj({ name: str(), quantity: int(), price: rupiah("Harga") })), subtotal: rupiah("Harga sebelum diskon"),
    discount: rupiah("Potongan voucher"), voucher_code: nullable(str()), tax: int("Selalu 0."), total: rupiah("Yang dibayar"),
    status: oneOf(PLAN_ORDER_STATUS), payment_type: nullable(str()), issued_at: date(), paid_at: nullable(date()),
  }),
  Service: obj({
    id: str(), slug: oneOf(SERVICE_SLUGS), name: str(), capabilities: list(oneOf(["image", "image_edit", "text"])), is_active: bool(),
    allowed_sizes: list(oneOf(SIZES)), allowed_qualities: list(oneOf(QUALITIES)),
  }),
  PromptHistory: obj({ id: int(), service: str(), title: str(), prompt: str(), form_state: freeObject("Isian form saat prompt dibuat."), created_at: date() }),
  UsageEntry: obj({
    id: int(), type: oneOf(["plan_grant", "reserve", "settle", "release", "admin_adjust", "expire"]),
    images: int("Negatif = terpakai."), tokens: int("Negatif = terpakai."), note: str(), created_at: date(),
  }),
  GenerationCreated: obj({ id: int(), status: oneOf(GENERATION_STATUS), images_reserved: int(), tokens_estimated: int(), quota: ref("Quota") }),
  Generation: obj({
    id: int(), service: oneOf(SERVICE_SLUGS), type: oneOf(["image", "image_edit", "text"]), status: oneOf(GENERATION_STATUS),
    options: freeObject("Pilihan `n`, `quality`, dan `aspect_ratio`. Kosong untuk teks."),
    size: nullable(oneOf(SIZES)), prompt: str(), images_reserved: int(), tokens_estimated: int(), total_tokens: nullable(int("Terisi setelah berhasil.")),
    error: nullable(obj({ message: str() })),
    assets: list({
      anyOf: [
        obj({ id: int(), kind: constant("image"), mime: str(), url: str() }),
        obj({ id: int(), kind: constant("text"), text_content: str() }),
      ],
    }),
    created_at: date(), finished_at: nullable(date()),
  }),
  Notification: obj({ id: int(), type: str("`payment`, `subscription`, `generation`, atau `support` (balasan live chat)."), title: str(), body: str(), read_at: nullable(date()), created_at: date() }),

  // /api
  Product: obj({ code: str(), name: str(), description: nullable(str()), price: rupiah("Harga"), strike_price: nullable(rupiah("Harga coret")) }),
  Order: obj(order, orderOptional),
  HistoryEntry: obj({
    id: int(), ts: int("Waktu dibuat (milidetik)."), mode: str(), label: nullable(str()), primaryColor: nullable(str()), prompt: str(),
    snapshot: nullable(freeObject("Isian form saat prompt dibuat.")),
  }),
  AffiliateSummary: obj({
    code: str(), link: str(), commission_per_sale: rupiah("Komisi per penjualan"), referrals: int("Jumlah akun yang mendaftar lewat kode ini."),
    commissions: {
      type: "object",
      description: "Per status komisi. Status tanpa data tidak dikirim.",
      properties: Object.fromEntries(COMMISSION_STATUS.map((k) => [k, obj({ count: int(), amount: rupiah("Jumlah") })])),
    },
  }),
  Settings: obj(settings),

  // Admin (beberapa langsung dari database, jadi memakai camelCase)
  AdminOrder: obj({ ...order, user: userRef }, orderOptional),
  AdminProduct: obj({
    id: int(), code: str(), name: str(), description: nullable(str()), price: rupiah("Harga"), strikePrice: nullable(rupiah("Harga coret")),
    isActive: bool(), createdAt: date(), updatedAt: date(),
  }),
  AdminVoucher: obj({
    id: int(), code: str(), type: oneOf(["percent", "fixed"]), value: int(), quota: nullable(int("`null` = tanpa batas.")), used: int(),
    startsAt: nullable(date()), endsAt: nullable(date()), isActive: bool(), createdAt: date(),
  }),
  Commission: obj(commission),
  AdminCommission: obj({
    ...commission,
    affiliate: obj({
      id: int(), userId: int(), code: str(), commissionAmount: int(), balance: int(), createdAt: date(), user: obj({ name: str(), email: str() }),
    }),
    order: nullable(obj({ orderCode: str() })),
    planOrder: nullable(obj({ orderCode: str(), planName: str() })),
  }),
  AdminPlan: obj({ ...plan, is_active: bool(), subscribers: int("Jumlah pelanggan saat ini.") }),
  AdminPlanOrder: obj({ ...planOrder, user: userRef, invoice_number: nullable(str()) }),
  AdminUserDetail: obj({
    message: str("Hanya ada setelah perubahan."), user: ref("User"), subscription: ref("Subscription"), quota: ref("Quota"),
    generations: int("Jumlah generate."), paid_plan_orders: int("Jumlah order plan yang lunas."),
  }, ["message"]),
  SupportMessage: obj({ id: int(), sender: oneOf(["user", "admin"]), body: str(), created_at: date() }),
  AdminSupportMessage: obj({
    id: int(), sender: oneOf(["user", "admin"]), body: str(), admin: nullable(obj({ id: int(), name: str() }, [], { description: "Admin yang membalas." })),
    read_at: nullable(date("Waktu pesan user dibaca admin. Selalu `null` untuk pesan admin.")), created_at: date(),
  }),
  SupportConversation: obj({ user: userRef, unread: int("Pesan user yang belum dibaca admin."), last_message: ref("AdminSupportMessage") }),
  MessageMeta: obj({ limit: int(), has_more: bool("Masih ada pesan yang lebih lama.") }),
  AdminGeneration: obj({
    id: int(), user: userRef, service: oneOf(SERVICE_SLUGS), type: oneOf(["image", "image_edit", "text"]), status: oneOf(GENERATION_STATUS),
    results: int("Jumlah hasil."), images_reserved: int(), total_tokens: nullable(int()), error: nullable(str()), created_at: date(), finished_at: nullable(date()),
  }),
};

// Dokumentasi /api/v1. Kodenya di src/routes/v1/.
import {
  body, bool, codePath, date, idPath, int, list, messagePaging, MIDTRANS_ERRORS, nullable, obj, oneOf, operations, pathParam, query, ref, SMTP_ERRORS, str,
} from "./helpers.js";
import { ex, ORDER, TOKEN } from "./examples.js";
import { GENERATION_STATUS, input, messageInput, QUALITIES, SERVICE_SLUGS, SIZES } from "./schemas.js";

const op = operations("v1", "tokenV1");
const data = (text, schema, example) => [text, obj({ success: { type: "boolean", const: true }, data: schema }), { success: true, data: example }];
const page = (text, schema, example, extra) => [
  text,
  obj({ success: { type: "boolean", const: true }, data: list(schema), meta: extra ? obj({ page: int(), limit: int(), total: int(), total_pages: int(), ...extra }) : ref("MetaV1") }),
  { success: true, data: [example], meta: { page: 1, limit: 20, total: 1, total_pages: 1, ...(extra ? { unread: 1 } : {}) } },
];
const done = data("Berhasil.", ref("Ok"), { ok: true });
const paging = [
  query("page", int(null, { minimum: 1, maximum: 100_000, default: 1 }), "Halaman."),
  query("limit", int(null, { minimum: 1, maximum: 100, default: 20 }), "Jumlah per halaman."),
];
const badPage = ["page", "Halaman minimal 1."];
const badId = ["id", "ID tidak valid."];
const badEmail = ["email", "Format email tidak valid."];
const badCode = ["code", "Kode order tidak valid."];
const cookie = { "Set-Cookie": { description: "Cookie httpOnly `dnm_refresh` berisi refresh token baru.", schema: str() } };
const upload = (max) => ({
  required: true,
  content: { "multipart/form-data": { schema: obj({ file: str(`JPG, PNG, atau WebP, maksimal ${max} MB.`, { contentMediaType: "application/octet-stream", format: "binary" }) }) } },
});
const uploadErrors = (max) => [
  [400, "Pilih file lebih dulu."], [400, "File gagal dibaca. Coba unggah ulang."], [400, "Foto harus JPG, PNG, atau WebP."],
  [413, `Ukuran file maksimal ${max} MB.`],
];

const AUTH = "v1: Akun dan sesi";
const BILLING = "v1: Plan dan pembayaran";
const GENERATE = "v1: Generate AI";
const STUDIO = "v1: Layanan, riwayat, dan kuota";
const NOTIF = "v1: Notifikasi";
const PUBLIC = "v1: Publik";

const formInput = { type: "object", description: "Isian form studio, maksimal 100 KB.", additionalProperties: true };
const imageOptions = obj({
  n: int("Jumlah gambar. Batasnya mengikuti plan.", { minimum: 1, maximum: 4 }),
  quality: oneOf(QUALITIES),
  aspect_ratio: oneOf(["1:1", "4:5", "9:16", "16:9"], "`1:1` = 1024x1024, `4:5` dan `9:16` = 1024x1536, `16:9` = 1536x1024."),
});
const prompts = (minItems) => list(str(null, { minLength: 1, maxLength: 20_000 }), { minItems, maxItems: 4, description: "Satu prompt per gambar; jumlahnya harus sama dengan `options.n`." });
const service = oneOf(SERVICE_SLUGS);
const ignored = list(int(), { description: "Diabaikan untuk jenis ini." });
const generationBody = {
  oneOf: [
    obj({ type: { type: "string", const: "image" }, service, prompts: prompts(1), options: imageOptions, input: formInput, upload_ids: ignored }, ["input", "upload_ids"], { title: "Gambar" }),
    obj({
      type: { type: "string", const: "image_edit" }, service, upload_ids: list(int(null, { minimum: 1 }), { minItems: 1, maxItems: 4, description: "Dari `POST /api/v1/uploads`." }),
      options: imageOptions, input: formInput, prompts: prompts(0),
    }, ["input", "prompts"], { title: "Edit foto" }),
    obj({ type: { type: "string", const: "text" }, service, input: formInput, prompts: prompts(0), options: { type: "object" }, upload_ids: ignored }, ["input", "prompts", "options", "upload_ids"], { title: "Teks" }),
  ],
};
const generateErrors = [
  [400, "Layanan ini tidak mendukung jenis generate tersebut."],
  [400, "Jumlah prompt harus sama dengan jumlah hasil."],
  [400, "Jumlah gambar melebihi batas plan."],
  [400, "Unggah foto produk lebih dulu."],
  [400, "Isian form tidak valid. Muat ulang halaman lalu coba lagi."],
  [402, "Kuota gambar periode ini tidak cukup. Dibutuhkan 2, sisa 1.", "QUOTA_EXCEEDED", { details: { quota: "images", required: 2, remaining: 1 } }],
  [403, "Layanan Copy Writing tidak termasuk plan Free.", "PLAN_REQUIRED"],
  [403, "Kualitas atau ukuran ini tidak termasuk plan kamu.", "PLAN_REQUIRED"],
  [429, "Batas harian tercapai. Sisa hari ini 0 gambar.", "DAILY_LIMIT_REACHED"],
  [503, "Generate AI belum dikonfigurasi di server."],
];
const idempotency = {
  name: "Idempotency-Key", in: "header", required: false, schema: str(null, { maxLength: 100 }),
  description: "Kunci unik per klik. Kirim ulang dengan kunci yang sama mengembalikan generate yang sama tanpa memotong kuota lagi.",
};
const generateNote =
  "Kuota dipotong di awal dan dikembalikan kalau gagal, ditolak, atau terputus lebih dari 5 menit. Hasilnya dibuat di latar belakang: panggil `GET /api/v1/generations/{id}` sampai `status` menjadi `succeeded`, `failed`, atau `rejected`.";
const generationMissing = [404, "Hasil generate tidak ditemukan."];

const historyInput = {
  service, title: nullable(str("Dipotong di 255 karakter.")), prompt: str(null, { maxLength: 200_000 }), form_state: nullable({ ...formInput, type: "object" }),
};
const historyExample = { service: "banner", title: "Promo kopi susu", prompt: "Poster promo kopi susu gaya minimalis", form_state: { headline: "Promo Kopi Susu" } };
const voucherErrors = [
  [400, "Kode voucher tidak valid atau sudah habis."],
  [400, "Voucher ini sudah pernah kamu pakai."],
  [400, `Voucher ini masih dipakai di order ${ORDER}. Bayar atau batalkan order itu dulu.`],
  [400, "Total pembayaran minimal Rp1.000."],
  [404, "Plan tidak ditemukan."],
];

export const v1Paths = {
  "/api/v1/public/settings": {
    get: op({ tag: PUBLIC, summary: "Pengaturan brand", ok: { 200: data("Brand, sosial media, dan kunci publik Midtrans.", ref("PublicSettings"), ex.publicSettings) } }),
  },
  "/api/v1/public/plans": {
    get: op({ tag: PUBLIC, summary: "Daftar plan aktif", ok: { 200: data("Urut dari yang termurah.", list(ref("Plan")), [ex.plan]) } }),
  },

  "/api/v1/auth/register": {
    post: op({
      tag: AUTH, summary: "Daftar akun", limit: [10, 15], invalid: ["password", "Password harus berisi huruf dan angka."],
      description: "Akun dibuat dengan status `inactive` dan kode OTP dikirim ke email. Akun tetap dibuat walau emailnya gagal terkirim: cek `email_sent` dan `verification.error`.",
      requestBody: body(
        obj({ name: input.name, email: input.email, password: input.password, ref: str("Kode referral affiliate. Boleh kosong.", { maxLength: 30, pattern: "^[A-Za-z0-9_-]*$" }) }, ["ref"]),
        { "Tanpa referral": { name: "Budi Santoso", email: "budi@example.com", password: "Contoh1234" }, "Dengan referral": { name: "Budi Santoso", email: "budi@example.com", password: "Contoh1234", ref: "SITI3F4A" } },
      ),
      errors: [
        [400, "Kode referral tidak ditemukan.", undefined, { errors: [{ field: "ref", message: "Kode referral tidak ditemukan." }] }],
        [409, "Email sudah terdaftar. Silakan masuk."],
      ],
      ok: {
        201: data("Akun dibuat.", obj({ id: int(), email: str(), email_sent: bool(), verification: ref("Verification") }),
          { id: 12, email: "budi@example.com", email_sent: true, verification: ex.verification }),
      },
    }),
  },
  "/api/v1/auth/verify-email": {
    post: op({
      tag: AUTH, summary: "Verifikasi email dengan OTP", limit: [20, 15], invalid: ["otp", "Kode verifikasi harus 6 angka."],
      description: "Kode berlaku 10 menit dan maksimal 5 kali salah. Setelah berhasil, status akun menjadi `active` dan pengguna bisa login.",
      requestBody: body(obj({ email: input.email, otp: input.otp }), { contoh: { email: "budi@example.com", otp: "123456" } }),
      errors: [
        [400, "Kode verifikasi salah.", "OTP_INVALID", { errors: [{ field: "otp", message: "Kode verifikasi salah." }] }],
        [400, "Kode sudah kedaluwarsa. Minta kode baru.", "OTP_EXPIRED"],
        [400, "Tautan tidak valid atau sudah kedaluwarsa."],
        [429, "Terlalu banyak salah kode. Minta kode baru.", "OTP_LOCKED"],
      ],
      ok: { 200: data("Email terverifikasi.", obj({ email: str() }), { email: "budi@example.com" }) },
    }),
  },
  "/api/v1/auth/resend-verification": {
    post: op({
      tag: AUTH, summary: "Kirim ulang kode OTP", limit: [10, 15], invalid: badEmail,
      description: "Jeda 60 detik dan maksimal 5 kode per jam. Email yang tidak terdaftar atau sudah terverifikasi tetap dijawab `ok`.",
      requestBody: body(obj({ email: input.email }), { contoh: { email: "budi@example.com" } }),
      errors: [[429, "Tunggu 45 detik sebelum meminta kode baru.", "OTP_COOLDOWN"], ...SMTP_ERRORS],
      ok: { 200: done },
    }),
  },
  "/api/v1/auth/login": {
    post: op({
      tag: AUTH, summary: "Login", limit: [5], invalid: badEmail, headers: cookie,
      description: "Salin `access_token` ke tombol **Authorize** (`tokenV1`). Token berlaku 15 menit; perpanjang lewat `/api/v1/auth/refresh`.",
      requestBody: body(obj({ email: input.email, password: input.passwordInput }), { contoh: { email: "budi@example.com", password: "Contoh1234" } }),
      errors: [
        [401, "Email atau password salah."],
        [403, "Email belum diverifikasi. Masukkan kode yang dikirim ke emailmu.", "EMAIL_NOT_VERIFIED"],
        [403, "Akun kamu dinonaktifkan. Hubungi admin."],
      ],
      ok: {
        200: data("Berhasil login.", obj({ access_token: str("64 karakter hex."), expires_in: int("Detik. Selalu 900 (15 menit)."), user: ref("Account") }),
          { ...ex.accessToken, user: ex.account }),
      },
    }),
  },
  "/api/v1/auth/refresh": {
    post: op({
      tag: AUTH, summary: "Perpanjang sesi", limit: [60], security: [{ refreshCookie: [] }], headers: cookie,
      description: "Memakai cookie `dnm_refresh` dari login, tanpa body. Cookie-nya diganti setiap kali dipakai. Di frontend, panggil dengan `credentials: \"include\"`.",
      errors: [[401, "Sesi berakhir. Silakan masuk lagi."], [403, "Akun kamu dinonaktifkan. Hubungi admin."], [503, "Server sedang sibuk. Coba lagi."]],
      ok: { 200: data("Access token baru.", ref("AccessToken"), ex.accessToken) },
    }),
  },
  "/api/v1/auth/forgot-password": {
    post: op({
      tag: AUTH, summary: "Minta link reset password", limit: [5, 15], invalid: badEmail,
      description: "Jawabannya sama untuk email yang terdaftar maupun tidak. Link berlaku 60 menit.",
      requestBody: body(obj({ email: input.email }), { contoh: { email: "budi@example.com" } }),
      errors: SMTP_ERRORS,
      ok: { 200: done },
    }),
  },
  "/api/v1/auth/reset-password": {
    post: op({
      tag: AUTH, summary: "Buat password baru dari link reset", limit: [10, 15], invalid: ["password", "Password minimal 8 karakter."],
      description: "Semua sesi ditutup, dan emailnya dianggap terverifikasi.",
      requestBody: body(obj({ token: input.resetToken, password: input.password }), { contoh: { token: TOKEN, password: "Contoh5678" } }),
      errors: [[400, "Link reset tidak valid atau sudah kedaluwarsa."]],
      ok: { 200: done },
    }),
  },
  "/api/v1/auth/logout": { post: op({ tag: AUTH, summary: "Logout dari perangkat ini", auth: "user", ok: { 200: done } }) },
  "/api/v1/auth/logout-all": { post: op({ tag: AUTH, summary: "Logout dari semua perangkat", auth: "user", ok: { 200: done } }) },
  "/api/v1/auth/me": { get: op({ tag: AUTH, summary: "Akun yang sedang login", auth: "user", ok: { 200: data("Akun, plan, dan sisa kuota.", ref("Account"), ex.account) } }) },
  "/api/v1/me": {
    patch: op({
      tag: AUTH, summary: "Ubah nama", auth: "user", invalid: ["name", "Nama minimal 2 karakter."],
      requestBody: body(obj({ name: input.name }), { contoh: { name: "Budi S." } }),
      ok: { 200: data("Akun setelah diubah.", ref("Account"), { ...ex.account, name: "Budi S." }) },
    }),
  },
  "/api/v1/me/password": {
    patch: op({
      tag: AUTH, summary: "Ganti password", auth: "user", limit: [10, 15], invalid: ["new_password", "Password baru harus berbeda dari password lama."],
      description: "Sesi di perangkat lain ditutup.",
      requestBody: body(obj({ current_password: input.passwordInput, new_password: input.password }), { contoh: { current_password: "Contoh1234", new_password: "Contoh5678" } }),
      errors: [[400, "Password lama salah.", undefined, { errors: [{ field: "current_password", message: "Password lama salah." }] }]],
      ok: { 200: done },
    }),
  },
  "/api/v1/me/sessions": { get: op({ tag: AUTH, summary: "Daftar sesi aktif", auth: "user", ok: { 200: data("Terakhir dipakai lebih dulu.", list(ref("Session")), [ex.session]) } }) },
  "/api/v1/me/avatar": {
    post: op({
      tag: AUTH, summary: "Ganti foto profil", auth: "user", limit: [20, 15], requestBody: upload(2), errors: uploadErrors(2),
      ok: { 200: data("Akun dengan foto baru.", ref("Account"), { ...ex.account, avatar_url: "http://localhost:3000/uploads/avatars/contoh.jpg" }) },
    }),
  },

  "/api/v1/billing/subscription": { get: op({ tag: BILLING, summary: "Langganan saat ini", auth: "user", ok: { 200: data("Pengguna baru otomatis mendapat plan Free.", ref("Subscription"), ex.subscription) } }) },
  "/api/v1/billing/vouchers/check": {
    post: op({
      tag: BILLING, summary: "Cek voucher", auth: "user", limit: [20, 15], invalid: ["voucher_code", "Kode voucher wajib diisi."],
      requestBody: body(obj({ plan_slug: input.code("Slug plan."), voucher_code: input.code("Huruf besar atau kecil sama saja.") }), { contoh: { plan_slug: "pro", voucher_code: "HEMAT20" } }),
      errors: voucherErrors,
      ok: {
        200: data("Harga setelah voucher.", obj({ voucher_code: str(), subtotal: int(), discount: int(), total: int() }),
          { voucher_code: "HEMAT20", subtotal: 249000, discount: 49800, total: 199200 }),
      },
    }),
  },
  "/api/v1/billing/checkout": {
    post: op({
      tag: BILLING, summary: "Beli plan", auth: "user", limit: [10], invalid: ["plan_slug", "Plan wajib diisi."],
      description: "Buka popup dengan `window.snap.pay(snap_token)`. Order pending yang sama dipakai lagi kalau tombol bayar diklik ulang. Voucher 100% langsung lunas: `status` = `paid` dan `snap_token` = `null`.",
      requestBody: body(obj({ plan_slug: input.code("Slug plan."), voucher_code: nullable(input.code("Kode voucher.")) }, ["voucher_code"]),
        { "Tanpa voucher": { plan_slug: "pro" }, "Dengan voucher": { plan_slug: "pro", voucher_code: "HEMAT20" } }),
      errors: [...voucherErrors, ...MIDTRANS_ERRORS],
      ok: {
        201: data("Order dibuat atau dilanjutkan.", obj({ order_number: str(), status: oneOf(["pending", "paid"]), snap_token: nullable(str()), redirect_url: nullable(str()) }), ex.checkoutPlan),
      },
    }),
  },
  "/api/v1/billing/orders": { get: op({ tag: BILLING, summary: "Riwayat order plan", auth: "user", params: paging, invalid: badPage, ok: { 200: page("Terbaru lebih dulu.", ref("PlanOrder"), ex.planOrder) } }) },
  "/api/v1/billing/orders/{code}": {
    get: op({
      tag: BILLING, summary: "Status satu order plan", auth: "user", params: [codePath], invalid: badCode, errors: [[404, "Order tidak ditemukan."]],
      description: "Selama masih `pending`, statusnya dicek langsung ke Midtrans.",
      ok: { 200: data("Detail order.", ref("PlanOrder"), ex.planOrder) },
    }),
  },
  "/api/v1/billing/orders/{code}/cancel": {
    post: op({
      tag: BILLING, summary: "Batalkan order yang masih menunggu", auth: "user", params: [codePath], invalid: badCode,
      errors: [[404, "Order tidak ditemukan."], [409, "Order ini sudah selesai."]],
      ok: { 200: data("Order dibatalkan.", ref("PlanOrder"), { ...ex.planOrder, status: "cancelled", payment_type: null, paid_at: null }) },
    }),
  },
  "/api/v1/billing/invoices": { get: op({ tag: BILLING, summary: "Daftar invoice", auth: "user", params: paging, invalid: badPage, ok: { 200: page("Terbaru lebih dulu.", ref("Invoice"), ex.invoice) } }) },
  "/api/v1/billing/invoices/{id}": {
    get: op({ tag: BILLING, summary: "Detail invoice", auth: "user", params: [idPath("invoice")], invalid: badId, errors: [[404, "Invoice tidak ditemukan."]], ok: { 200: data("Detail invoice.", ref("Invoice"), ex.invoice) } }),
  },
  "/api/v1/billing/invoices/{id}/pdf": {
    get: op({
      tag: BILLING, summary: "Unduh invoice PDF", auth: "user", params: [idPath("invoice")], invalid: badId, errors: [[404, "Invoice tidak ditemukan."]], ok: {},
      raw: { description: "File PDF, mis. `INV-2026-12-00012.pdf`.", content: { "application/pdf": { schema: { type: "string", format: "binary" } } } },
    }),
  },

  "/api/v1/uploads": {
    post: op({
      tag: GENERATE, summary: "Unggah foto produk", auth: "user", limit: [30, 15], requestBody: upload(10), errors: uploadErrors(10),
      description: "Dipakai di `upload_ids` untuk generate jenis `image_edit`.",
      ok: { 201: data("Foto disimpan.", obj({ upload_id: int() }), { upload_id: 18 }) },
    }),
  },
  "/api/v1/generations": {
    get: op({
      tag: GENERATE, summary: "Galeri hasil", auth: "user", invalid: badPage,
      params: [
        ...paging, query("service", service, "Slug layanan."), query("type", oneOf(["image", "image_edit", "text"]), "Jenis generate."),
        query("status", oneOf(GENERATION_STATUS), "Status."), query("from", date(), "Dibuat sejak."), query("to", date(), "Dibuat sampai."),
      ],
      ok: { 200: page("Terbaru lebih dulu.", ref("Generation"), ex.generation) },
    }),
    post: op({
      tag: GENERATE, summary: "Buat gambar, edit foto, atau teks", auth: "user", limit: [20], invalid: ["options.quality", "quality harus salah satu dari: low, medium, high."],
      description: `${generateNote}\n\nUntuk \`image_edit\` dan \`text\`, prompt disusun server dari \`input\` kalau \`prompts\` tidak dikirim.`,
      params: [idempotency],
      requestBody: body(generationBody, {
        Gambar: { type: "image", service: "banner", prompts: ["Poster promo kopi susu gaya minimalis"], options: { n: 1, quality: "medium", aspect_ratio: "1:1" }, input: { headline: "Promo Kopi Susu" } },
        "Edit foto": { type: "image_edit", service: "tryonaffiliate", upload_ids: [18], prompts: ["Model memakai kaos ini di studio foto"], options: { n: 1, quality: "medium", aspect_ratio: "4:5" } },
        Teks: { type: "text", service: "copywriting", prompts: ["Tulis caption promo kopi susu"] },
      }),
      errors: generateErrors,
      ok: { 202: data("Diterima, hasilnya dibuat di latar belakang.", ref("GenerationCreated"), ex.generationCreated) },
    }),
  },
  "/api/v1/generations/{id}": {
    get: op({ tag: GENERATE, summary: "Status dan hasil generate", auth: "user", params: [idPath("generate")], invalid: badId, errors: [generationMissing], ok: { 200: data("Detail generate.", ref("Generation"), ex.generation) } }),
    delete: op({ tag: GENERATE, summary: "Hapus hasil", auth: "user", params: [idPath("generate")], invalid: badId, errors: [generationMissing, [409, "Tunggu sampai prosesnya selesai."]], ok: { 200: done } }),
  },
  "/api/v1/generations/{id}/regenerate": {
    post: op({
      tag: GENERATE, summary: "Ulangi dengan isian yang sama", auth: "user", limit: [20], params: [idPath("generate"), idempotency], invalid: badId, description: generateNote,
      errors: [generationMissing, ...generateErrors],
      ok: { 202: data("Generate baru diterima.", ref("GenerationCreated"), { ...ex.generationCreated, id: 41 }) },
    }),
  },
  "/api/v1/generations/{id}/cancel": {
    post: op({
      tag: GENERATE, summary: "Batalkan yang masih antre", auth: "user", params: [idPath("generate")], invalid: badId,
      errors: [generationMissing, [409, "Proses sudah berjalan, tidak bisa dibatalkan."]],
      ok: {
        200: data("Dibatalkan, kuota kembali.", ref("Generation"),
          { ...ex.generation, status: "cancelled", total_tokens: null, assets: [], error: { message: "Dibatalkan. Kuotamu sudah dikembalikan." } }),
      },
    }),
  },
  "/api/v1/generations/{id}/assets/{assetId}/download": {
    get: op({
      tag: GENERATE, summary: "Unduh satu hasil", auth: "user", invalid: badId, errors: [generationMissing, [404, "Berkas tidak ditemukan."]], ok: {},
      params: [idPath("generate"), pathParam("assetId", str(), "ID hasil, dari `assets[].id`.", "55")],
      raw: {
        description: "File gambar, atau file .txt untuk hasil teks.",
        content: Object.fromEntries([...["image/jpeg", "image/png", "image/webp"].map((m) => [m, { schema: { type: "string", format: "binary" } }]), ["text/plain", { schema: { type: "string" } }]]),
      },
    }),
  },

  "/api/v1/services": { get: op({ tag: STUDIO, summary: "Daftar layanan studio", auth: "user", ok: { 200: data("Semua layanan.", list(ref("Service")), [{ id: "banner", slug: "banner", name: "Design Feeds", capabilities: ["image"], is_active: true, allowed_sizes: SIZES, allowed_qualities: QUALITIES }]) } }) },
  "/api/v1/prompt-histories": {
    get: op({
      tag: STUDIO, summary: "Riwayat prompt", auth: "user", invalid: badPage,
      params: [...paging, query("service", service, "Slug layanan."), query("search", str(null, { maxLength: 100 }), "Cari di judul.")],
      ok: { 200: page("Terbaru lebih dulu.", ref("PromptHistory"), ex.promptHistory) },
    }),
    post: op({
      tag: STUDIO, summary: "Simpan prompt", auth: "user", invalid: ["prompt", "Prompt wajib diisi."],
      description: "Paling banyak 500 riwayat per akun; yang paling lama dihapus otomatis.",
      requestBody: body(obj(historyInput, ["title", "form_state"]), { contoh: historyExample }),
      ok: { 201: data("Tersimpan.", ref("PromptHistory"), ex.promptHistory) },
    }),
    delete: op({ tag: STUDIO, summary: "Hapus semua riwayat", auth: "user", ok: { 200: done } }),
  },
  "/api/v1/prompt-histories/import": {
    post: op({
      tag: STUDIO, summary: "Impor riwayat lama dari browser", auth: "user", invalid: ["entries", "entries minimal berisi 1 item."],
      description: "Hanya sekali per akun, 1 sampai 200 riwayat, body maksimal 10 MB.",
      requestBody: body(obj({ entries: list(obj({ ...historyInput, created_at: date() }, ["title", "form_state"]), { minItems: 1, maxItems: 200 }) }), { contoh: { entries: [{ ...historyExample, created_at: ex.T0 }] } }),
      errors: [[409, "Riwayat lama sudah pernah diimpor."]],
      ok: { 201: data("Jumlah yang diimpor.", obj({ imported: int() }), { imported: 1 }) },
    }),
  },
  "/api/v1/prompt-histories/{id}": {
    delete: op({ tag: STUDIO, summary: "Hapus satu riwayat", auth: "user", params: [idPath("riwayat")], invalid: badId, errors: [[404, "Riwayat tidak ditemukan."]], ok: { 200: done } }),
  },
  "/api/v1/usage/summary": {
    get: op({
      tag: STUDIO, summary: "Sisa kuota", auth: "user",
      ok: {
        200: data("Kuota periode ini.", obj({
          images_left: int(), tokens_left: int(), daily_images_left: int(), image_quota: int(), token_quota: int(), images_used: int(), tokens_used: int(), daily_image_limit: int(), resets_at: date(),
        }), { ...ex.quota, image_quota: 150, token_quota: 220000, images_used: 2, tokens_used: 2712, daily_image_limit: 25, resets_at: ex.subscription.current_period_end }),
      },
    }),
  },
  "/api/v1/usage/history": { get: op({ tag: STUDIO, summary: "Riwayat pemakaian kuota", auth: "user", params: paging, invalid: badPage, ok: { 200: page("Terbaru lebih dulu.", ref("UsageEntry"), ex.usage) } }) },
  "/api/v1/usage/estimate": {
    get: op({
      tag: STUDIO, summary: "Perkiraan kuota sebelum generate", auth: "user", invalid: ["quality", "quality wajib diisi."],
      description: "`quality`, `size`, dan `n` wajib untuk `image` dan `image_edit`. Kuota yang tidak cukup tetap dijawab 200 dengan `sufficient: false`.",
      params: [
        query("type", oneOf(["text", "image", "image_edit"]), "Jenis generate.", true), query("quality", oneOf(QUALITIES), "Kualitas gambar."),
        query("size", oneOf(SIZES), "Ukuran gambar."), query("n", int(null, { minimum: 1, maximum: 10 }), "Jumlah gambar."),
      ],
      ok: { 200: data("Perkiraan.", obj({ images: int(), tokens: int(), sufficient: bool(), reason: str("Hanya ada kalau tidak cukup.") }, ["reason"]), { images: 1, tokens: 1356, sufficient: true }) },
    }),
  },

  "/api/v1/notifications": { get: op({ tag: NOTIF, summary: "Daftar notifikasi", auth: "user", params: paging, invalid: badPage, ok: { 200: page("Jumlah yang belum dibaca ada di `meta.unread`.", ref("Notification"), ex.notification, { unread: int() }) } }) },
  "/api/v1/notifications/read-all": { patch: op({ tag: NOTIF, summary: "Tandai semua sudah dibaca", auth: "user", ok: { 200: done } }) },
  "/api/v1/notifications/{id}/read": {
    patch: op({ tag: NOTIF, summary: "Tandai satu sudah dibaca", auth: "user", params: [idPath("notifikasi")], invalid: badId, errors: [[404, "Notifikasi tidak ditemukan."]], ok: { 200: done } }),
  },
  "/api/v1/support/messages": {
    get: op({
      tag: "Live chat", summary: "Pesan live chat", auth: "user", params: messagePaging, invalid: ["limit", "limit minimal 1."],
      description: "Pesan terbaru, urut dari yang paling lama. Membukanya juga menandai notifikasi `support` sudah dibaca.",
      ok: { 200: ["Berhasil.", obj({ success: { type: "boolean", const: true }, data: list(ref("SupportMessage")), meta: ref("MessageMeta") }), { success: true, data: [ex.supportMessage], meta: { limit: 200, has_more: false } }] },
    }),
    post: op({
      tag: "Live chat", summary: "Kirim pesan ke admin", auth: "user", invalid: ["body", "Pesan wajib diisi."], limit: [20],
      requestBody: body(messageInput, { contoh: { body: ex.supportMessage.body } }),
      ok: { 201: data("Pesan terkirim.", ref("SupportMessage"), ex.supportMessage) },
    }),
  },
};

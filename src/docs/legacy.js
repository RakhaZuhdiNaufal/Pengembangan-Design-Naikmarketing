// Dokumentasi /api (API lama) dan webhook Midtrans. Endpoint admin ada di admin.js.
import {
  body, codePath, idPath, int, list, MIDTRANS_ERRORS, nullable, obj, oneOf, operations, query, ref, SMTP_ERRORS, str, bool,
} from "./helpers.js";
import { CLIENT_KEY, ex, ORDER, TOKEN } from "./examples.js";
import { input, ORDER_STATUS, PLAN_ORDER_STATUS, schemas, SERVICE_SLUGS } from "./schemas.js";

const op = operations("legacy", "tokenLama");
const message = (text) => ["Berhasil.", ref("Message"), { message: text }];
const withUser = (text) => ["Berhasil.", obj({ message: str(), user: ref("User") }), { message: text, user: ex.user }];

const GENERAL = "Umum";
const AUTH = "Lama: Akun";
const PUBLIC = "Lama: Publik";
const PAY = "Lama: Paket dan pembayaran";
const HISTORY = "Lama: Riwayat prompt";
const AFFILIATE = "Lama: Affiliate";
const WEBHOOK = "Webhook Midtrans";

const badEmail = ["email", "Format email tidak valid."];
const unpaid = [402, "Selesaikan pembayaran dulu untuk memakai fitur ini.", "PAYMENT_REQUIRED"];
const voucherErrors = [[400, "Kode voucher tidak valid atau sudah habis."], [404, "Paket tidak ditemukan."]];
const MODES = SERVICE_SLUGS.filter((s) => s !== "generate"); // sama dengan MODES di histories.js, diuji di test/docs.test.js
const orderProps = schemas.Order.properties;

const entry = obj({
  mode: oneOf(MODES), label: nullable(str(null, { maxLength: 255 })), primaryColor: nullable(input.color), prompt: str(null, { minLength: 1, maxLength: 200_000 }),
  snapshot: nullable({ type: "object", description: "Isian form, maksimal 100 KB.", additionalProperties: true }), ts: int("Waktu dibuat (milidetik).", { minimum: 0 }),
}, ["label", "primaryColor", "snapshot", "ts"]);
const importEntry = { ...entry, description: "Field lain dari hasil export (mis. `id`) diabaikan.", additionalProperties: true };
const importList = list(importEntry, { minItems: 1, maxItems: 500 });
const { id: _id, ts: _ts, ...newEntry } = ex.history;

export const legacyPaths = {
  "/": { get: op({ tag: GENERAL, summary: "Identitas API", ok: { 200: ["API berjalan.", obj({ name: str(), status: str() }), { name: "Design Naikmarketing API", status: "ok" }] } }) },
  "/api/health": { get: op({ tag: GENERAL, summary: "Cek server hidup", description: "Tidak mengecek database.", ok: { 200: ["Server hidup.", obj({ status: str(), time: str(null, { format: "date-time" }) }), { status: "ok", time: ex.T0 }] } }) },

  "/api/register": {
    post: op({
      tag: AUTH, summary: "Daftar akun", limit: [10, 15], invalid: ["phone", "Nomor HP tidak valid (contoh: 081234567890)."],
      description: "Langsung mengembalikan token, tapi checkout baru bisa setelah email diverifikasi. Akun tetap dibuat walau emailnya gagal terkirim: cek `verification`.",
      requestBody: body(
        obj({ name: input.name, email: input.email, phone: input.phone, password: input.password, password_confirmation: str("Kalau dikirim, harus sama dengan `password`."), ref: input.code("Kode referral affiliate.") }, ["phone", "password_confirmation", "ref"]),
        { contoh: { name: "Budi Santoso", email: "budi@example.com", phone: "081234567890", password: "Contoh1234", password_confirmation: "Contoh1234" } },
      ),
      errors: [
        [400, "Kode referral tidak ditemukan.", undefined, { errors: [{ field: "ref", message: "Kode referral tidak ditemukan." }] }],
        [409, "Email sudah terdaftar. Silakan login."],
      ],
      ok: {
        201: ["Akun dibuat.", obj({ ...schemas.Login.properties, verification: ref("Verification") }),
          { ...ex.login, user: { ...ex.user, status: "inactive", is_active: false, activated_at: null, email_verified_at: null }, verification: ex.verification }],
      },
    }),
  },
  "/api/email/verify-otp": {
    post: op({
      tag: AUTH, summary: "Verifikasi email dengan OTP", auth: "user", limit: [20, 15], invalid: ["otp", "Kode verifikasi harus 6 angka."],
      description: "Kode berlaku 10 menit dan maksimal 5 kali salah.",
      requestBody: body(obj({ otp: input.otp }), { contoh: { otp: "123456" } }),
      errors: [
        [400, "Kode verifikasi salah.", "OTP_INVALID", { errors: [{ field: "otp", message: "Kode verifikasi salah." }] }],
        [400, "Kode sudah kedaluwarsa. Minta kode baru.", "OTP_EXPIRED"],
        [429, "Terlalu banyak salah kode. Minta kode baru.", "OTP_LOCKED"],
      ],
      ok: { 200: withUser("Email berhasil diverifikasi.") },
    }),
  },
  "/api/email/resend-otp": {
    post: op({
      tag: AUTH, summary: "Kirim ulang kode OTP", auth: "user", limit: [10, 15], description: "Tanpa body. Jeda 60 detik dan maksimal 5 kode per jam.",
      errors: [
        [409, "Email sudah terverifikasi.", "ALREADY_VERIFIED"],
        [429, "Tunggu 45 detik sebelum meminta kode baru.", "OTP_COOLDOWN", { retry_after: 45 }],
        ...SMTP_ERRORS,
      ],
      ok: { 200: ["Kode terkirim.", obj({ message: str(), verification: ref("Verification") }), { message: "Kode verifikasi baru sudah dikirim ke email kamu.", verification: ex.verification }] },
    }),
  },
  "/api/login": {
    post: op({
      tag: AUTH, summary: "Login (juga untuk admin)", limit: [5], invalid: badEmail,
      description: "Salin `access_token` ke tombol **Authorize** (`tokenLama`). Untuk endpoint admin, login dengan akun ber-role `admin`. Masa berlakunya mengikuti `TOKEN_TTL_DAYS` (bawaan 30 hari).",
      requestBody: body(obj({ email: input.email, password: input.passwordInput }), { contoh: { email: "budi@example.com", password: "Contoh1234" } }),
      errors: [[401, "Email atau password salah."], [403, "Akun kamu dinonaktifkan. Hubungi admin."]],
      ok: { 200: ["Berhasil login.", ref("Login"), ex.login] },
    }),
  },
  "/api/logout": { post: op({ tag: AUTH, summary: "Logout", auth: "user", ok: { 200: message("Berhasil logout.") } }) },
  "/api/user-profile": {
    get: op({ tag: AUTH, summary: "Profil", auth: "user", ok: { 200: ["Profil.", obj({ user: ref("User") }), { user: ex.user }] } }),
    patch: op({
      tag: AUTH, summary: "Ubah profil", auth: "user", invalid: ["name", "Nama minimal 2 karakter."], description: "Isi minimal satu field. `phone` kosong menghapus nomornya.",
      requestBody: body(obj({ name: input.name, phone: input.phone }, ["name", "phone"], { minProperties: 1 }), { contoh: { name: "Budi Santoso", phone: "081234567890" } }),
      errors: [[400, "Tidak ada data yang diubah.", undefined, { errors: [{ field: null, message: "Tidak ada data yang diubah." }] }]],
      ok: { 200: withUser("Profil diperbarui.") },
    }),
  },
  "/api/change-password": {
    post: op({
      tag: AUTH, summary: "Ganti password", auth: "user", limit: [10, 15], invalid: ["new_password_confirmation", "Konfirmasi password baru tidak cocok."],
      description: "Perangkat lain otomatis keluar.",
      requestBody: body(obj({ current_password: input.passwordInput, new_password: input.password, new_password_confirmation: str("Harus sama dengan `new_password`.") }),
        { contoh: { current_password: "Contoh1234", new_password: "Contoh5678", new_password_confirmation: "Contoh5678" } }),
      errors: [[400, "Password lama salah.", undefined, { errors: [{ field: "current_password", message: "Password lama salah." }] }]],
      ok: { 200: message("Password berhasil diperbarui.") },
    }),
  },
  "/api/forgot-password": {
    post: op({
      tag: AUTH, summary: "Minta link reset password", limit: [5, 15], invalid: badEmail, description: "Jawabannya sama untuk email yang terdaftar maupun tidak. Link berlaku 60 menit.",
      requestBody: body(obj({ email: input.email }), { contoh: { email: "budi@example.com" } }),
      errors: SMTP_ERRORS,
      ok: { 200: message("Kalau email terdaftar, link reset password sudah dikirim.") },
    }),
  },
  "/api/reset-password": {
    post: op({
      tag: AUTH, summary: "Buat password baru dari link reset", limit: [10, 15], invalid: ["password_confirmation", "Konfirmasi password tidak cocok."],
      requestBody: body(obj({ token: input.resetToken, password: input.password, password_confirmation: str("Harus sama dengan `password`.") }),
        { contoh: { token: TOKEN, password: "Contoh5678", password_confirmation: "Contoh5678" } }),
      errors: [[400, "Link reset tidak valid atau sudah kedaluwarsa."]],
      ok: { 200: message("Password berhasil direset. Silakan login.") },
    }),
  },

  "/api/config": {
    get: op({
      tag: PUBLIC, summary: "Konfigurasi landing dan studio",
      ok: {
        200: ["Brand, harga, dan kunci publik Midtrans.",
          obj({
            ...schemas.Settings.properties, price: nullable(int()), priceStrike: nullable(int()), resellerPrice: nullable(int()), resellerStrike: nullable(int()),
            midtrans: obj({ clientKey: str(), snapJsUrl: str(), isProduction: bool() }),
          }),
          {
            ...ex.settings, price: 99000, priceStrike: 700000, resellerPrice: 290000, resellerStrike: 2000000,
            midtrans: { clientKey: CLIENT_KEY, snapJsUrl: "https://app.sandbox.midtrans.com/snap/snap.js", isProduction: false },
          }],
      },
    }),
  },
  "/api/recent-purchases": {
    get: op({
      tag: PUBLIC, summary: "10 pembelian terakhir",
      ok: { 200: ["Email disamarkan.", obj({ data: list(obj({ email: str(), product: str(), paid_at: nullable(str(null, { format: "date-time" })) })) }), { data: [{ email: "bud*****@example.com", product: ex.product.name, paid_at: ex.T1 }] }] },
    }),
  },
  "/api/products": { get: op({ tag: PAY, summary: "Daftar paket", ok: { 200: ["Paket aktif, urut dari yang termurah.", obj({ data: list(ref("Product")) }), { data: [ex.product] }] } }) },
  "/api/vouchers/check": {
    post: op({
      tag: PAY, summary: "Cek voucher", auth: "user", limit: [20, 15], invalid: ["voucher_code", "Kode voucher wajib diisi."],
      requestBody: body(obj({ product_code: input.code("Kode paket."), voucher_code: input.code("Kode voucher.") }), { contoh: { product_code: "regular", voucher_code: "HEMAT20" } }),
      errors: voucherErrors,
      ok: { 200: ["Harga setelah voucher.", obj({ subtotal: int(), discount: int(), total: int() }), { subtotal: 99000, discount: 19800, total: 79200 }] },
    }),
  },
  "/api/checkout": {
    post: op({
      tag: PAY, summary: "Beli paket", auth: "user", limit: [10], invalid: ["product_code", "Paket wajib diisi."],
      description: "Buka popup dengan `window.snap.pay(snap_token)`. Voucher 100% langsung lunas, tanpa `snap_token` dan `client_key`.",
      requestBody: body(obj({ product_code: input.code("Kode paket."), voucher_code: input.code("Kode voucher.") }, ["voucher_code"]), { contoh: { product_code: "regular" } }),
      errors: [
        ...voucherErrors, [400, "Total pembayaran minimal Rp1.000."],
        [403, "Email belum diverifikasi. Masukkan kode yang dikirim ke email kamu.", "EMAIL_NOT_VERIFIED"],
        [409, "Kamu sudah membeli paket ini, tidak perlu bayar lagi.", "ALREADY_ACTIVE"],
        ...MIDTRANS_ERRORS,
      ],
      ok: {
        200: ["Order pending yang sama dipakai lagi.", obj({ ...orderProps, client_key: str(), reused: { type: "boolean", const: true } }), { ...ex.order, client_key: CLIENT_KEY, reused: true }],
        201: ["Order dibuat.", obj({ ...orderProps, client_key: str("Kunci publik untuk Snap di browser.") }, ["snap_token", "redirect_url", "client_key"]), { ...ex.order, client_key: CLIENT_KEY }],
      },
    }),
  },
  "/api/orders": { get: op({ tag: PAY, summary: "50 order terakhir", auth: "user", ok: { 200: ["Terbaru lebih dulu.", obj({ data: list(ref("Order")) }), { data: [ex.paidOrder] }] } }) },
  "/api/orders/{code}": {
    get: op({
      tag: PAY, summary: "Status satu order", auth: "user", params: [codePath], invalid: ["code", "Kode order tidak valid."], errors: [[404, "Order tidak ditemukan."]],
      description: "Selama masih `pending`, statusnya dicek langsung ke Midtrans.",
      ok: { 200: ["Detail order.", obj({ ...orderProps, account_status: schemas.User.properties.status }, ["snap_token", "redirect_url"]), { ...ex.paidOrder, account_status: "active" }] },
    }),
  },

  "/api/payments/midtrans/notification": {
    post: op({
      tag: WEBHOOK, summary: "Notifikasi pembayaran dari Midtrans", limit: [120],
      description: [
        "Dipanggil oleh server Midtrans, bukan frontend. Isi URL ini di Dashboard Midtrans → Settings → Payment → Notification URL. Berlaku untuk order lama dan order plan.",
        "`signature_key` = SHA-512 dari `order_id + status_code + gross_amount + Server Key`.",
        "Isi notifikasi tidak langsung dipercaya: status selalu diambil ulang dari API Midtrans. Isi notifikasi hanya dipakai kalau API itu tidak bisa dihubungi dan signature-nya valid. Order dengan nominal yang tidak cocok tidak diubah.",
      ].join("\n\n"),
      requestBody: body(
        obj({
          order_id: str("Kode order.", { minLength: 1, maxLength: 50 }), transaction_status: str("`settlement`, `capture`, `pending`, `expire`, `deny`, `cancel`, `failure`, `refund`, atau `partial_refund`.", { maxLength: 30 }),
          status_code: str(null, { maxLength: 5 }), gross_amount: str(null, { maxLength: 30 }), signature_key: str(null, { maxLength: 200 }), fraud_status: str(null, { maxLength: 30 }),
          payment_type: str(), transaction_id: str(),
        }, ["transaction_status", "status_code", "gross_amount", "signature_key", "fraud_status", "payment_type", "transaction_id"], { additionalProperties: true, description: "Field lain dari Midtrans ikut disimpan." }),
        {
          contoh: {
            order_id: ORDER, transaction_status: "settlement", status_code: "200", gross_amount: "199200.00", signature_key: "0123456789abcdef".repeat(8),
            fraud_status: "accept", payment_type: "qris", transaction_id: "00000000-1111-2222-3333-444444444444",
          },
        },
      ),
      errors: [[400, "Notifikasi tidak valid."], [403, "Signature tidak valid."]],
      ok: {
        200: ["Diterima. `status` tidak ada kalau ordernya tidak dikenal (mis. notifikasi uji dari dashboard).",
          obj({ message: str(), status: oneOf([...new Set([...ORDER_STATUS, ...PLAN_ORDER_STATUS])], "Status order setelah diproses.") }, ["status"]), { message: "OK", status: "paid" }],
      },
    }),
  },

  "/api/histories": {
    get: op({
      tag: HISTORY, summary: "Riwayat prompt", auth: "user", invalid: ["page", "Halaman minimal 1."], errors: [unpaid],
      params: [query("mode", oneOf(MODES), "Jenis layanan."), query("page", int(null, { minimum: 1, maximum: 100_000, default: 1 }), "Halaman."), query("per_page", int(null, { minimum: 1, maximum: 100, default: 30 }), "Jumlah per halaman.")],
      ok: { 200: ["Terbaru lebih dulu.", obj({ data: list(ref("HistoryEntry")), meta: ref("Meta") }), { data: [ex.history], meta: { page: 1, per_page: 30, total: 1 } }] },
    }),
    post: op({
      tag: HISTORY, summary: "Simpan prompt", auth: "user", invalid: ["primaryColor", "Warna harus kode hex, mis. #ef4444."], errors: [unpaid],
      description: "Paling banyak 500 riwayat per akun; yang paling lama dihapus otomatis.",
      requestBody: body(entry, { contoh: newEntry }),
      ok: { 201: ["Tersimpan.", ref("HistoryEntry"), ex.history] },
    }),
    delete: op({ tag: HISTORY, summary: "Hapus semua riwayat", auth: "user", errors: [unpaid], ok: { 200: message("3 riwayat dihapus.") } }),
  },
  "/api/histories/import": {
    post: op({
      tag: HISTORY, summary: "Impor file hasil export", auth: "user", invalid: ["0.prompt", "Prompt (baris 1) wajib diisi."], description: "Berupa daftar langsung atau `{ entries: [...] }`, 1 sampai 500 riwayat.",
      requestBody: body({ anyOf: [importList, obj({ entries: importList })] }, { Daftar: [ex.history], "Dengan entries": { entries: [ex.history] } }),
      errors: [unpaid, [400, "File riwayat harus berupa daftar (array) hasil export."]],
      ok: { 201: ["Berhasil.", obj({ message: str(), imported: int() }), { message: "Import 1 entri sukses.", imported: 1 }] },
    }),
  },
  "/api/histories/{id}": {
    delete: op({ tag: HISTORY, summary: "Hapus satu riwayat", auth: "user", params: [idPath("riwayat")], invalid: ["id", "ID tidak valid."], errors: [unpaid, [404, "Riwayat tidak ditemukan."]], ok: { 200: message("Riwayat dihapus.") } }),
  },

  "/api/affiliate/me": {
    get: op({ tag: AFFILIATE, summary: "Kode dan komisi affiliate", auth: "user", errors: [[404, "Kamu belum bergabung di program affiliate."]], ok: { 200: ["Ringkasan affiliate.", ref("AffiliateSummary"), ex.affiliate] } }),
  },
  "/api/affiliate/join": {
    post: op({
      tag: AFFILIATE, summary: "Gabung affiliate", auth: "user", errors: [unpaid], description: "Tanpa body. Kalau sudah bergabung, data yang ada dikembalikan.",
      ok: { 201: ["Ringkasan affiliate.", ref("AffiliateSummary"), { ...ex.affiliate, referrals: 0, commissions: {} }] },
    }),
  },
};

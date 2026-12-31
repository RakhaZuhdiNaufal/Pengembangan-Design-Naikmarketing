// Dokumentasi /api/admin. Kodenya di src/routes/admin.js dan adminPlans.js.
import { body, codePath, date, idPath, int, list, messagePaging, nullable, obj, oneOf, operations, query, ref, str, bool } from "./helpers.js";
import { ex } from "./examples.js";
import { COMMISSION_STATUS, GENERATION_STATUS, input, messageInput, ORDER_STATUS, PLAN_ORDER_STATUS, planInput, SERVICE_SLUGS, settingsInput, USER_STATUS } from "./schemas.js";

const legacy = operations("legacy", "tokenLama");
const op = (o) => legacy({ auth: "admin", ...o });

const USERS = "Admin: Pengguna";
const ORDERS = "Admin: Order dan komisi";
const CATALOG = "Admin: Paket, plan, dan voucher";
const CHAT = "Admin: Live chat";
const SYSTEM = "Admin: Statistik dan pengaturan";

const paging = [
  query("page", int(null, { minimum: 1, maximum: 100_000, default: 1 }), "Halaman."),
  query("per_page", int(null, { minimum: 1, maximum: 100, default: 20 }), "Jumlah per halaman."),
];
const filters = (statuses, q) => [...paging, query("q", str(null, { maxLength: 100 }), q), query("status", oneOf(statuses), "Status.")];
const page = (name, example) => ["Terbaru lebih dulu.", obj({ data: list(ref(name)), meta: ref("Meta") }), { data: [example], meta: { page: 1, per_page: 20, total: 1 } }];
const all = (name, example) => ["Semua data.", obj({ data: list(ref(name)) }), { data: [example] }];
const optional = (props) => obj(props, Object.keys(props), { minProperties: 1 });

const badPage = ["page", "Halaman minimal 1."];
const badId = ["id", "ID tidak valid."];
const noUser = [404, "User tidak ditemukan."];
const empty = [400, "Tidak ada data yang diubah.", undefined, { errors: [{ field: null, message: "Tidak ada data yang diubah." }] }];
const duplicate = (field) => [409, `Data sudah ada (duplikat): ${field}.`];
const strike = [400, "Harga coret harus lebih besar dari harga."];

const productInput = {
  code: input.code("Disimpan dalam huruf kecil."), name: str(null, { minLength: 2, maxLength: 100 }), description: nullable(str(null, { maxLength: 2000 })),
  price: { ...input.money, minimum: 1000 }, strike_price: nullable({ ...input.money, description: "Harga coret, harus lebih besar dari harga." }), is_active: bool(),
};
const voucherInput = {
  code: str("Disimpan dalam huruf besar.", { minLength: 3, maxLength: 30, pattern: "^[A-Za-z0-9_-]+$" }), type: oneOf(["percent", "fixed"]),
  value: int("Persen (maksimal 100) atau rupiah.", { minimum: 1, maximum: 1_000_000_000 }), quota: nullable(int("`null` = tanpa batas.", { minimum: 1, maximum: 1_000_000 })),
  starts_at: nullable(date()), ends_at: nullable(date("Harus setelah `starts_at`.")), is_active: bool(),
};
const voucherErrors = [[400, "Diskon persen maksimal 100."], [400, "Tanggal berakhir harus setelah tanggal mulai."], duplicate("vouchers_code_key")];
const planErrors = [[400, "Plan Free harus gratis dan tetap aktif."], [400, "Harga minimal Rp1.000."], strike];
const { slug: _slug, ...planChanges } = planInput;
const { id: _id, ...planExample } = ex.plan;
const delta = int("Boleh negatif untuk mengurangi.", { minimum: -1_000_000_000, maximum: 1_000_000_000, default: 0 });
const settingsOk = ["Semua pengaturan.", ref("Settings"), ex.settings];
const userDetail = (text) => ["Detail pengguna, langganan, dan kuota.", ref("AdminUserDetail"), { ...(text ? { message: text } : {}), ...ex.adminUser }];

export const adminPaths = {
  "/api/admin/stats": {
    get: op({
      tag: SYSTEM, summary: "Angka ringkasan",
      ok: {
        200: ["Angka tanpa awalan `plan_` berasal dari order lama.",
          obj({
            users: int(), active_users: int(), paid_orders: int(), pending_orders: int(), revenue: int("Rupiah."), plan_paid_orders: int(), plan_pending_orders: int(),
            plan_revenue: int("Rupiah."), generations: int("Generate yang berhasil."),
          }),
          { users: 120, active_users: 98, paid_orders: 40, pending_orders: 3, revenue: 3960000, plan_paid_orders: 14, plan_pending_orders: 2, plan_revenue: 3486000, generations: 512 }],
      },
    }),
  },
  "/api/admin/settings": {
    get: op({ tag: SYSTEM, summary: "Pengaturan brand dan affiliate", ok: { 200: settingsOk } }),
    put: op({
      tag: SYSTEM, summary: "Ubah pengaturan", invalid: ["brandName", "brandName minimal 2 karakter."], description: "Kirim hanya yang diubah. Nama field yang tidak dikenal ditolak.", errors: [empty],
      requestBody: body({ ...optional(settingsInput), additionalProperties: false }, { contoh: { tagline: "AI Design Studio", accentColor: "#ef4444" } }),
      ok: { 200: settingsOk },
    }),
  },

  "/api/admin/users": {
    get: op({ tag: USERS, summary: "Daftar pengguna", params: filters(USER_STATUS, "Cari di email atau nama."), invalid: badPage, ok: { 200: page("User", ex.user) } }),
  },
  "/api/admin/users/{id}": {
    get: op({ tag: USERS, summary: "Detail pengguna", params: [idPath("pengguna")], invalid: badId, errors: [noUser], ok: { 200: userDetail() } }),
    patch: op({
      tag: USERS, summary: "Ubah status atau role", params: [idPath("pengguna")], invalid: ["status", "Status harus salah satu dari: inactive, active, suspended."],
      description: "`active` pada akun yang belum verifikasi = emailnya dianggap terverifikasi. `suspended` menutup semua sesinya.",
      requestBody: body(optional({ status: oneOf(USER_STATUS), role: oneOf(["user", "admin"]) }), { Blokir: { status: "suspended" }, "Jadikan admin": { role: "admin" } }),
      errors: [empty, [400, "Tidak bisa menurunkan role atau menonaktifkan akun sendiri."], [400, "Email user ini sudah diverifikasi. Gunakan blokir untuk menutup aksesnya."], noUser],
      ok: { 200: ["Berhasil.", obj({ message: str(), user: ref("User") }), { message: "User diperbarui.", user: { ...ex.user, status: "suspended", is_active: false } }] },
    }),
  },
  "/api/admin/users/{id}/plan": {
    post: op({
      tag: USERS, summary: "Ganti plan tanpa pembayaran", params: [idPath("pengguna")], invalid: ["plan_slug", "Plan wajib diisi."],
      requestBody: body(obj({ plan_slug: input.code("Slug plan.") }), { contoh: { plan_slug: "pro" } }),
      errors: [[400, "User sudah memakai plan Free."], noUser, [404, "Plan tidak ditemukan."]],
      ok: { 200: userDetail("Plan user diganti.") },
    }),
  },
  "/api/admin/users/{id}/quota": {
    post: op({
      tag: USERS, summary: "Tambah atau kurangi kuota", params: [idPath("pengguna")], invalid: ["note", "Catatan minimal 3 karakter."],
      description: "`images` dan `tokens` tidak boleh dua-duanya 0. Pengguna bisa membaca `note` di riwayat pemakaiannya.",
      requestBody: body(obj({ images: delta, tokens: delta, note: str(null, { minLength: 3, maxLength: 200 }) }, ["images", "tokens"]), { contoh: { images: 10, tokens: 15000, note: "Kompensasi gangguan" } }),
      errors: [
        [400, "Isi jumlah gambar atau token yang diubah.", undefined, { errors: [{ field: "images", message: "Isi jumlah gambar atau token yang diubah." }] }],
        [400, "Pengurangan melebihi sisa kuota (5 gambar, 5000 token)."], noUser,
      ],
      ok: { 200: userDetail("Kuota user diubah.") },
    }),
  },
  "/api/admin/users/{id}/usage": {
    get: op({ tag: USERS, summary: "Riwayat kuota pengguna", params: [idPath("pengguna"), ...paging], invalid: badPage, errors: [noUser], ok: { 200: page("UsageEntry", ex.usage) } }),
  },
  "/api/admin/generations": {
    get: op({
      tag: USERS, summary: "Pemakaian AI", description: "Tanpa prompt dan hasilnya, karena itu milik pengguna.", invalid: badPage,
      params: [...filters(GENERATION_STATUS, "Cari di email."), query("service", oneOf(SERVICE_SLUGS), "Slug layanan."), query("user_id", int(null, { minimum: 1 }), "ID pengguna.")],
      ok: { 200: page("AdminGeneration", ex.adminGeneration) },
    }),
  },

  "/api/admin/support/conversations": {
    get: op({
      tag: CHAT, summary: "Daftar percakapan", params: filters(["unread"], "Cari di email atau nama."), invalid: badPage,
      description: "Satu baris per pengguna. `status=unread` hanya menampilkan yang punya pesan belum dibaca.",
      ok: {
        200: ["Pesan terbaru lebih dulu.",
          obj({ data: list(ref("SupportConversation")), meta: obj({ page: int(), per_page: int(), total: int(), unread: int("Jumlah percakapan yang belum dibaca, tanpa filter.") }) }),
          { data: [{ user: ex.person, unread: 1, last_message: ex.adminSupportMessage }], meta: { page: 1, per_page: 20, total: 1, unread: 1 } }],
      },
    }),
  },
  "/api/admin/support/conversations/{id}/messages": {
    get: op({
      tag: CHAT, summary: "Isi percakapan", params: [idPath("pengguna"), ...messagePaging], invalid: ["limit", "limit minimal 1."], errors: [noUser],
      description: "Pesan terbaru, urut dari yang paling lama. Tidak menandai pesan sudah dibaca.",
      ok: { 200: ["Berhasil.", obj({ user: obj({ id: int(), name: str(), email: str() }), data: list(ref("AdminSupportMessage")), meta: ref("MessageMeta") }), { user: ex.person, data: [ex.adminSupportMessage], meta: { limit: 200, has_more: false } }] },
    }),
    post: op({
      tag: CHAT, summary: "Balas pengguna", params: [idPath("pengguna")], invalid: ["body", "Pesan wajib diisi."], errors: [noUser],
      description: "Pengguna mendapat satu notifikasi `support` sampai ia membuka chat.",
      requestBody: body(messageInput, { contoh: { body: "Halo, kami cek dulu ya." } }),
      ok: { 201: ["Balasan terkirim.", ref("AdminSupportMessage"), { ...ex.adminSupportMessage, id: 72, sender: "admin", body: "Halo, kami cek dulu ya.", admin: { id: 1, name: "Admin" } }] },
    }),
  },
  "/api/admin/support/conversations/{id}/read": {
    patch: op({
      tag: CHAT, summary: "Tandai pesan sudah dibaca", params: [idPath("pengguna")], invalid: ["last_id", "ID pesan terakhir wajib diisi."], errors: [noUser],
      requestBody: body(obj({ last_id: int("ID pesan terakhir yang tampil. Pesan sesudahnya tetap belum dibaca.", { minimum: 1, maximum: 2_147_483_647 }) }), { contoh: { last_id: 71 } }),
      ok: { 200: ["Berhasil.", ref("Message"), { message: "Pesan ditandai sudah dibaca." }] },
    }),
  },

  "/api/admin/orders": { get: op({ tag: ORDERS, summary: "Daftar order lama", params: filters(ORDER_STATUS, "Cari di kode order atau email."), invalid: badPage, ok: { 200: page("AdminOrder", { ...ex.paidOrder, user: ex.person }) } }) },
  "/api/admin/orders/{code}/mark-paid": {
    post: op({
      tag: ORDERS, summary: "Tandai order lama lunas", params: [codePath], invalid: ["code", "Kode order tidak valid."], description: "Untuk pembayaran di luar Midtrans. Tanpa body.",
      errors: [[404, "Order tidak ditemukan."], [409, "Order sudah lunas."], [409, "Order sudah di-refund, tidak bisa ditandai lunas."]],
      ok: { 200: ["Berhasil.", ref("Message"), { message: "Order ditandai lunas." }] },
    }),
  },
  "/api/admin/plan-orders": { get: op({ tag: ORDERS, summary: "Daftar order plan", params: filters(PLAN_ORDER_STATUS, "Cari di kode order atau email."), invalid: badPage, ok: { 200: page("AdminPlanOrder", ex.adminPlanOrder) } }) },
  "/api/admin/plan-orders/{code}/mark-paid": {
    post: op({
      tag: ORDERS, summary: "Tandai order plan lunas", params: [codePath], invalid: ["code", "Kode order tidak valid."],
      description: "Plan langsung aktif, invoice terbit, dan tagihan Midtrans yang masih terbuka ditutup. Tanpa body.",
      errors: [[404, "Order tidak ditemukan."], [409, "Order sudah lunas."], [409, "Order sudah di-refund, tidak bisa ditandai lunas."]],
      ok: { 200: ["Berhasil.", obj({ message: str(), order: ref("AdminPlanOrder") }), { message: "Order ditandai lunas, plan diaktifkan.", order: { ...ex.adminPlanOrder, payment_type: "manual" } }] },
    }),
  },
  "/api/admin/commissions": {
    get: op({
      tag: ORDERS, summary: "Daftar komisi affiliate", description: "`planOrder` terisi untuk order plan, `order` untuk order lama. Parameter `q` diterima tapi belum menyaring apa pun.", invalid: badPage,
      params: filters(COMMISSION_STATUS, "Belum dipakai."), ok: { 200: page("AdminCommission", ex.adminCommission) },
    }),
  },
  "/api/admin/commissions/{id}": {
    patch: op({
      tag: ORDERS, summary: "Ubah status komisi", params: [idPath("komisi")], invalid: ["status", "Status wajib diisi."],
      description: "Alurnya `pending` → `approved` → `paid`. `pending` dan `approved` bisa diubah ke `cancelled`.",
      requestBody: body(obj({ status: oneOf(COMMISSION_STATUS) }), { contoh: { status: "approved" } }),
      errors: [[400, "Status komisi tidak bisa diubah dari paid ke pending."], [404, "Komisi tidak ditemukan."]],
      ok: { 200: ["Komisi setelah diubah.", ref("Commission"), { ...ex.commission, status: "approved" }] },
    }),
  },

  "/api/admin/products": {
    get: op({ tag: CATALOG, summary: "Daftar paket lama", ok: { 200: all("AdminProduct", ex.adminProduct) } }),
    post: op({
      tag: CATALOG, summary: "Tambah paket", invalid: ["price", "Harga minimal Rp1.000."], errors: [strike, duplicate("products_code_key")],
      requestBody: body(obj(productInput, ["description", "strike_price", "is_active"]), { contoh: { code: "regular", name: "Design Naikmarketing - Akses Selamanya", price: 99000, strike_price: 700000 } }),
      ok: { 201: ["Paket dibuat.", ref("AdminProduct"), ex.adminProduct] },
    }),
  },
  "/api/admin/products/{id}": {
    patch: op({
      tag: CATALOG, summary: "Ubah paket", params: [idPath("paket")], invalid: ["price", "Harga minimal Rp1.000."],
      requestBody: body(optional(productInput), { contoh: { price: 89000 } }),
      errors: [empty, strike, [404, "Produk tidak ditemukan."], duplicate("products_code_key")],
      ok: { 200: ["Paket setelah diubah.", ref("AdminProduct"), { ...ex.adminProduct, price: 89000 }] },
    }),
  },
  "/api/admin/plans": {
    get: op({ tag: CATALOG, summary: "Daftar plan", description: "Termasuk yang tidak aktif.", ok: { 200: all("AdminPlan", ex.adminPlan) } }),
    post: op({
      tag: CATALOG, summary: "Tambah plan", invalid: ["name", "Nama minimal 2 karakter."], errors: [...planErrors, duplicate("plans_slug_key")],
      requestBody: body(obj(planInput, ["badge", "strike_price", "is_active"], { additionalProperties: false }), { contoh: planExample }),
      ok: { 201: ["Plan dibuat.", ref("AdminPlan"), { ...ex.adminPlan, subscribers: 0 }] },
    }),
  },
  "/api/admin/plans/{id}": {
    patch: op({
      tag: CATALOG, summary: "Ubah plan", params: [idPath("plan")], invalid: ["name", "Nama minimal 2 karakter."], description: "Harga dan jatah kuota baru berlaku mulai pembelian berikutnya; batas pemakaian langsung berlaku. `slug` tidak bisa diubah.",
      requestBody: body({ ...optional(planChanges), additionalProperties: false }, { contoh: { price: 199000, strike_price: 249000 } }),
      errors: [empty, ...planErrors, [404, "Plan tidak ditemukan."]],
      ok: { 200: ["Plan setelah diubah.", ref("AdminPlan"), { ...ex.adminPlan, price: 199000, strike_price: 249000 }] },
    }),
  },
  "/api/admin/vouchers": {
    get: op({ tag: CATALOG, summary: "Daftar voucher", ok: { 200: all("AdminVoucher", ex.adminVoucher) } }),
    post: op({
      tag: CATALOG, summary: "Tambah voucher", invalid: ["type", "Tipe harus salah satu dari: percent, fixed."], errors: voucherErrors,
      requestBody: body(obj(voucherInput, ["quota", "starts_at", "ends_at", "is_active"]), { contoh: { code: "HEMAT20", type: "percent", value: 20, quota: 100, ends_at: ex.adminVoucher.endsAt } }),
      ok: { 201: ["Voucher dibuat.", ref("AdminVoucher"), { ...ex.adminVoucher, used: 0 }] },
    }),
  },
  "/api/admin/vouchers/{id}": {
    patch: op({
      tag: CATALOG, summary: "Ubah voucher", params: [idPath("voucher")], invalid: ["value", "Nilai minimal 1."],
      requestBody: body(optional(voucherInput), { Nonaktifkan: { is_active: false }, "Ubah kuota": { quota: 200 } }),
      errors: [empty, ...voucherErrors, [400, "Kuota tidak boleh lebih kecil dari yang sudah terpakai (4)."], [404, "Voucher tidak ditemukan."]],
      ok: { 200: ["Voucher setelah diubah.", ref("AdminVoucher"), { ...ex.adminVoucher, isActive: false }] },
    }),
  },
};

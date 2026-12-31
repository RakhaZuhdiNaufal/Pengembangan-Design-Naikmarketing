// Uji validasi input: semua data salah harus ditolak dengan status & pesan yang jelas (bukan error 500).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || "mysql://root:@localhost:3306/design_naikmarketing_test";
process.env.MIDTRANS_SERVER_KEY = "SB-Mid-server-TESTKEY";
process.env.MIDTRANS_CLIENT_KEY = "SB-Mid-client-TESTKEY";
process.env.SMTP_HOST = "";
process.env.NODE_ENV = "test";
execSync("npx prisma migrate deploy", { env: process.env, stdio: "ignore" });

const { createApp } = await import("../src/app.js");
const { prisma } = await import("../src/lib/prisma.js");
const { checkedFetch } = await import("./spec.js");
const bcrypt = (await import("bcryptjs")).default;

const realFetch = checkedFetch; // jawaban API dicocokkan dengan dokumentasi Swagger
globalThis.fetch = async (url, init) => {
  const u = String(url);
  if (u.includes("/snap/v1/transactions")) return Response.json({ token: "snap-x", redirect_url: "https://x" }, { status: 201 });
  if (u.includes("midtrans.com")) return Response.json({ status_code: "404" }, { status: 404 });
  return realFetch(url, init);
};
const origLog = console.log;
console.log = (...a) => (String(a[0]).startsWith("[mail:dev]") ? undefined : origLog(...a));

let server, base;
const tok = {};

async function api(method, path, { token, body, raw, headers = {} } = {}) {
  const res = await realFetch(base + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    body: raw !== undefined ? raw : body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

// Helper: pastikan ditolak dengan status tertentu dan pesan berbahasa Indonesia mengandung `contains`
async function rejects(promise, status, contains) {
  const r = await promise;
  assert.equal(r.status, status, `status ${r.status}: ${JSON.stringify(r.data)}`);
  assert.equal(typeof r.data.message, "string");
  if (contains) assert.match(r.data.message, contains);
  return r;
}

before(async () => {
  await prisma.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS=0");
  for (const t of ["support_messages", "uploads", "generation_assets", "generations", "notifications", "invoices", "subscriptions", "plan_orders", "usage_ledger", "sessions", "affiliate_commissions", "payment_notifications", "orders", "prompt_histories", "access_tokens", "password_resets", "email_verifications", "affiliates", "vouchers", "products", "app_settings", "users"]) {
    await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${t}`);
  }
  await prisma.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS=1");
  await prisma.product.create({ data: { code: "regular", name: "Akses Selamanya", price: 99000, strikePrice: 700000 } });
  await prisma.user.create({ data: { name: "Admin", email: "admin@test.local", password: await bcrypt.hash("adminpass123", 4), role: "admin", status: "active" } });
  // Sudah membeli paket, jadi boleh memakai riwayat di API lama.
  const { id: productId } = await prisma.product.findUniqueOrThrow({ where: { code: "regular" } });
  await prisma.user.create({
    data: {
      name: "Aktif", email: "aktif@test.local", password: await bcrypt.hash("aktifpass123", 4), status: "active",
      orders: { create: { orderCode: "DNM-20260101-0000AAAA", productId, subtotal: 99000, total: 99000, status: "paid" } },
    },
  });

  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
  tok.admin = (await api("POST", "/login", { body: { email: "admin@test.local", password: "adminpass123" } })).data.access_token;
  tok.active = (await api("POST", "/login", { body: { email: "aktif@test.local", password: "aktifpass123" } })).data.access_token;
});

after(async () => {
  server?.close();
  await prisma.$disconnect();
  console.log = origLog;
});

// ---------------------------------------------------------------- umum
test("body bukan JSON / JSON rusak / endpoint salah", async () => {
  await rejects(api("POST", "/login", { raw: "email=a", headers: { "Content-Type": "application/x-www-form-urlencoded" } }), 415, /JSON/);
  await rejects(api("POST", "/login", { raw: "{email:" }), 400, /JSON tidak valid/);
  await rejects(api("POST", "/login", { raw: "" }), 400, /Email wajib diisi/);
  await rejects(api("GET", "/tidak-ada"), 404, /tidak ditemukan/);
});

test("token salah format / tidak ada", async () => {
  await rejects(api("GET", "/user-profile"), 401);
  await rejects(api("GET", "/user-profile", { token: "abc" }), 401);
  await rejects(api("GET", "/user-profile", { token: "a".repeat(64) }), 401);
});

// ---------------------------------------------------------------- register
test("register: setiap field divalidasi", async () => {
  const ok = { name: "Budi Santoso", email: "budi@mail.com", password: "rahasia123", phone: "081234567890" };
  await rejects(api("POST", "/register", { body: { ...ok, name: undefined } }), 400, /Nama wajib diisi/);
  await rejects(api("POST", "/register", { body: { ...ok, name: "B" } }), 400, /Nama minimal 2/);
  await rejects(api("POST", "/register", { body: { ...ok, name: "<script>" } }), 400, /Nama hanya boleh/);
  await rejects(api("POST", "/register", { body: { ...ok, name: 123 } }), 400, /Nama harus berupa teks/);
  await rejects(api("POST", "/register", { body: { ...ok, email: "bukan-email" } }), 400, /Format email/);
  await rejects(api("POST", "/register", { body: { ...ok, email: "a".repeat(190) + "@x.com" } }), 400, /Email maksimal/);
  await rejects(api("POST", "/register", { body: { ...ok, password: "pendek1" } }), 400, /Password minimal 8/);
  await rejects(api("POST", "/register", { body: { ...ok, password: "hurufsaja" } }), 400, /huruf dan angka/);
  await rejects(api("POST", "/register", { body: { ...ok, password: "12345678" } }), 400, /huruf dan angka/);
  await rejects(api("POST", "/register", { body: { ...ok, password: "x1".repeat(40) } }), 400, /Password maksimal 72/);
  await rejects(api("POST", "/register", { body: { ...ok, password_confirmation: "lain12345" } }), 400, /Konfirmasi password tidak cocok/);
  await rejects(api("POST", "/register", { body: { ...ok, phone: "12345" } }), 400, /Nomor HP tidak valid/);
  await rejects(api("POST", "/register", { body: { ...ok, ref: "TIDAKADA" } }), 400, /referral tidak ditemukan/);
  await rejects(api("POST", "/register", { body: { ...ok, ref: "a b;" } }), 400, /Kode hanya boleh/);

  const r = await api("POST", "/register", { body: { ...ok, email: "  BUDI@Mail.com ", phone: "+62 812-3456-7890" } });
  assert.equal(r.status, 201);
  assert.equal(r.data.user.email, "budi@mail.com");
  assert.equal(r.data.user.phone, "+6281234567890");
  tok.budi = r.data.access_token;
  assert.deepEqual(r.data.verification, {
    email_sent: false, error: "SMTP_NOT_CONFIGURED", message: "Konfigurasi SMTP belum tersedia. Silakan hubungi administrator.",
    expires_in: 600, resend_after: 60,
  });
  await rejects(api("POST", "/checkout", { token: tok.budi, body: { product_code: "regular" } }), 403, /Email belum diverifikasi/);
  for (const otp of [undefined, 123456, "12345", "abcdef", "1234567"]) await rejects(api("POST", "/email/verify-otp", { token: tok.budi, body: { otp } }), 400, /Kode verifikasi/);
  await rejects(api("POST", "/email/verify-otp", { body: { otp: "123456" } }), 401);
  await prisma.user.update({ where: { email: "budi@mail.com" }, data: { emailVerifiedAt: new Date(), status: "active" } });
  await rejects(api("POST", "/register", { body: ok }), 409, /sudah terdaftar/);
});

test("respons error berisi daftar field yang salah", async () => {
  const r = await api("POST", "/register", { body: { email: "x", password: "1" } });
  assert.equal(r.status, 400);
  const fields = r.data.errors.map((e) => e.field);
  assert.ok(fields.includes("name") && fields.includes("email") && fields.includes("password"));
});

// ---------------------------------------------------------------- login & password
test("login: input kosong / salah tipe / email tidak terdaftar", async () => {
  await rejects(api("POST", "/login", { body: { email: "budi@mail.com" } }), 400, /Password wajib diisi/);
  await rejects(api("POST", "/login", { body: { email: "budi@mail.com", password: "" } }), 400, /Password wajib diisi/);
  await rejects(api("POST", "/login", { body: { email: ["x"], password: "a" } }), 400, /Email harus berupa teks/);
  await rejects(api("POST", "/login", { body: { email: "tidakada@mail.com", password: "rahasia123" } }), 401, /Email atau password salah/);
});

test("ubah profil & ganti password divalidasi", async () => {
  await rejects(api("PATCH", "/user-profile", { token: tok.budi, body: {} }), 400, /Tidak ada data/);
  await rejects(api("PATCH", "/user-profile", { token: tok.budi, body: { phone: "abc" } }), 400, /Nomor HP/);
  const ok = await api("PATCH", "/user-profile", { token: tok.budi, body: { phone: "" } });
  assert.equal(ok.data.user.phone, null);

  const cp = (b) => api("POST", "/change-password", { token: tok.budi, body: b });
  await rejects(cp({ current_password: "rahasia123", new_password: "baru12345" }), 400, /Konfirmasi password baru wajib/);
  await rejects(cp({ current_password: "rahasia123", new_password: "baru12345", new_password_confirmation: "beda12345" }), 400, /tidak cocok/);
  await rejects(cp({ current_password: "rahasia123", new_password: "rahasia123", new_password_confirmation: "rahasia123" }), 400, /harus berbeda/);
  await rejects(cp({ current_password: "salah12345", new_password: "baru12345", new_password_confirmation: "baru12345" }), 400, /Password lama salah/);
});

test("lupa & reset password divalidasi", async () => {
  await rejects(api("POST", "/forgot-password", { body: { email: "ngawur" } }), 400, /Format email/);
  const f = await api("POST", "/forgot-password", { body: { email: "tidakada@mail.com" } });
  assert.equal(f.data.code, "SMTP_NOT_CONFIGURED"); // sama untuk email terdaftar maupun tidak
  await rejects(api("POST", "/reset-password", { body: { token: "123", password: "baru12345", password_confirmation: "baru12345" } }), 400, /Link reset tidak valid/);
  await rejects(api("POST", "/reset-password", { body: { token: "a".repeat(64), password: "baru12345", password_confirmation: "baru12345" } }), 400, /tidak valid atau sudah kedaluwarsa/);
});

// ---------------------------------------------------------------- checkout & order
test("checkout & voucher divalidasi", async () => {
  await rejects(api("POST", "/checkout", { token: tok.budi, body: {} }), 400, /Paket wajib diisi/);
  await rejects(api("POST", "/checkout", { token: tok.budi, body: { product_code: "x'; DROP" } }), 400, /Kode hanya boleh/);
  await rejects(api("POST", "/checkout", { token: tok.budi, body: { product_code: "premium" } }), 404, /Paket tidak ditemukan/);
  await rejects(api("POST", "/checkout", { token: tok.budi, body: { product_code: "regular", voucher_code: "SALAH" } }), 400, /voucher tidak valid/);
  await rejects(api("POST", "/vouchers/check", { token: tok.budi, body: { product_code: "regular" } }), 400, /Kode voucher wajib/);
  await rejects(api("POST", "/checkout", { token: tok.active, body: { product_code: "regular" } }), 409, /sudah membeli/);

  // voucher yang membuat total di bawah minimum ditolak
  await prisma.voucher.create({ data: { code: "HAMPIRGRATIS", type: "fixed", value: 98500 } });
  await rejects(api("POST", "/checkout", { token: tok.budi, body: { product_code: "regular", voucher_code: "HAMPIRGRATIS" } }), 400, /minimal Rp1\.000/);
  // voucher kedaluwarsa & kuota habis
  await prisma.voucher.create({ data: { code: "LEWAT", type: "percent", value: 10, endsAt: new Date(Date.now() - 1000) } });
  await prisma.voucher.create({ data: { code: "HABIS", type: "percent", value: 10, quota: 1, used: 1 } });
  await rejects(api("POST", "/vouchers/check", { token: tok.budi, body: { product_code: "regular", voucher_code: "LEWAT" } }), 400, /voucher tidak valid/);
  await rejects(api("POST", "/vouchers/check", { token: tok.budi, body: { product_code: "regular", voucher_code: "HABIS" } }), 400, /voucher tidak valid/);
});

test("kode order & ID di URL divalidasi", async () => {
  await rejects(api("GET", "/orders/ngawur", { token: tok.budi }), 400, /Kode order tidak valid/);
  await rejects(api("GET", "/orders/DNM-20261210-AAAAAAAA", { token: tok.budi }), 404, /Order tidak ditemukan/);
  await rejects(api("DELETE", "/histories/abc", { token: tok.active }), 400, /ID harus berupa angka/);
  await rejects(api("DELETE", "/histories/-5", { token: tok.active }), 400, /ID tidak valid/);
  await rejects(api("PATCH", "/admin/users/1.5", { token: tok.admin, body: { status: "active" } }), 400, /bilangan bulat/);
});

test("webhook: body tidak lengkap ditolak, order tidak dikenal tanpa signature ditolak", async () => {
  await rejects(api("POST", "/payments/midtrans/notification", { body: {} }), 400, /Notifikasi tidak valid/);
  await rejects(api("POST", "/payments/midtrans/notification", { body: { order_id: 123 } }), 400);
  await rejects(api("POST", "/payments/midtrans/notification", { body: { order_id: "DNM-X", transaction_status: "settlement" } }), 403, /Signature/);
});

// ---------------------------------------------------------------- riwayat
test("riwayat prompt divalidasi", async () => {
  const add = (b) => api("POST", "/histories", { token: tok.active, body: b });
  await rejects(add({ prompt: "x" }), 400, /Mode wajib diisi/);
  await rejects(add({ mode: "video", prompt: "x" }), 400, /Mode harus salah satu dari/);
  await rejects(add({ mode: "banner", prompt: "   " }), 400, /Prompt wajib diisi/);
  await rejects(add({ mode: "banner", prompt: "x", primaryColor: "merah" }), 400, /kode hex/);
  await rejects(add({ mode: "banner", prompt: "x", snapshot: "teks" }), 400, /Snapshot harus berupa objek/);
  await rejects(add({ mode: "banner", prompt: "x", snapshot: { big: "a".repeat(110 * 1024) } }), 400, /terlalu besar/);
  await rejects(api("GET", "/histories?per_page=1000", { token: tok.active }), 400, /maksimal 100/);
  await rejects(api("GET", "/histories?mode=xx", { token: tok.active }), 400, /Mode harus/);
  await rejects(api("POST", "/histories/import", { token: tok.active, body: { a: 1 } }), 400, /harus berupa daftar/);
  await rejects(api("POST", "/histories/import", { token: tok.active, body: [] }), 400, /kosong/);
  await rejects(api("POST", "/histories/import", { token: tok.active, body: [{ mode: "banner", prompt: "ok" }, { mode: "x", prompt: "y" }] }), 400, /baris 2/);
  const ok = await add({ mode: "banner", prompt: "ok", primaryColor: "#fff", snapshot: { a: 1 } });
  assert.equal(ok.status, 201);
});

// ---------------------------------------------------------------- admin
test("admin: filter, user, produk, voucher, komisi, pengaturan divalidasi", async () => {
  const A = { token: tok.admin };
  await rejects(api("GET", "/admin/users?status=hapus", A), 400, /Status harus salah satu/);
  await rejects(api("GET", "/admin/orders?status=lunas", A), 400, /Status harus salah satu/);
  await rejects(api("PATCH", "/admin/users/999999", { ...A, body: { status: "active" } }), 404, /User tidak ditemukan/);
  await rejects(api("PATCH", "/admin/users/1", { ...A, body: {} }), 400, /Tidak ada data/);
  await rejects(api("PATCH", "/admin/users/1", { ...A, body: { role: "user" } }), 400, /akun sendiri/);
  await rejects(api("PATCH", "/admin/users/2", { ...A, body: { role: "superadmin" } }), 400, /Role harus/);

  await rejects(api("POST", "/admin/products", { ...A, body: { code: "x", name: "Paket", price: 500 } }), 400, /Harga minimal Rp1\.000/);
  await rejects(api("POST", "/admin/products", { ...A, body: { code: "pro", name: "Pro", price: 100000, strike_price: 50000 } }), 400, /Harga coret harus lebih besar/);
  await rejects(api("POST", "/admin/products", { ...A, body: { code: "pro", name: "Pro", price: "100000" } }), 400, /Harga harus berupa angka/);
  await rejects(api("POST", "/admin/products", { ...A, body: { code: "regular", name: "Dobel", price: 100000 } }), 409, /duplikat/);
  await rejects(api("PATCH", "/admin/products/999", { ...A, body: { price: 5000 } }), 404, /Produk tidak ditemukan/);
  await rejects(api("PATCH", "/admin/products/1", { ...A, body: { price: 800000 } }), 400, /Harga coret/); // > strike 700000

  await rejects(api("POST", "/admin/vouchers", { ...A, body: { code: "BESAR", type: "percent", value: 150 } }), 400, /maksimal 100/);
  await rejects(api("POST", "/admin/vouchers", { ...A, body: { code: "TGL", type: "fixed", value: 1000, starts_at: "2027-01-10", ends_at: "2027-01-01" } }), 400, /setelah tanggal mulai/);
  await rejects(api("POST", "/admin/vouchers", { ...A, body: { code: "TGL2", type: "fixed", value: 1000, ends_at: "bukan-tanggal" } }), 400, /bukan tanggal/);
  await rejects(api("POST", "/admin/vouchers", { ...A, body: { code: "X", type: "fixed", value: 1000 } }), 400, /minimal 3/);
  const habis = await prisma.voucher.findUnique({ where: { code: "HABIS" } });
  await rejects(api("PATCH", `/admin/vouchers/${habis.id}`, { ...A, body: { quota: 0 } }), 400, /Kuota minimal 1/);

  await rejects(api("PATCH", "/admin/commissions/999", { ...A, body: { status: "paid" } }), 404, /Komisi tidak ditemukan/);

  await rejects(api("PUT", "/admin/settings", { ...A, body: { hacker: true } }), 400, /Field tidak dikenal: hacker/);
  await rejects(api("PUT", "/admin/settings", { ...A, body: { instagramUrl: "javascript:alert(1)" } }), 400, /URL yang valid/);
  await rejects(api("PUT", "/admin/settings", { ...A, body: { accentColor: "red" } }), 400);
  await rejects(api("PUT", "/admin/settings", { ...A, body: { affiliatePerSignup: -5 } }), 400, /minimal 0/);
  const ok = await api("PUT", "/admin/settings", { ...A, body: { accentColor: "#7c3aed", brandName: "Studio Baru" } });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.brandName, "Studio Baru");

  await rejects(api("POST", "/admin/orders/BUKAN-KODE/mark-paid", A), 400, /Kode order tidak valid/);
  await rejects(api("GET", "/admin/stats", { token: tok.active }), 403, /Khusus admin/);
});

test("tidak ada input yang bisa memicu error 500", async () => {
  const weird = [null, 0, true, "x", [], { $gt: "" }, { a: { b: { c: [1, 2] } } }];
  const endpoints = [
    ["POST", "/register"], ["POST", "/login"], ["POST", "/forgot-password"], ["POST", "/reset-password"],
    ["POST", "/email/verify-otp", tok.budi], ["POST", "/email/resend-otp", tok.budi], ["POST", "/checkout", tok.budi], ["POST", "/vouchers/check", tok.budi], ["POST", "/histories", tok.active],
    ["PATCH", "/user-profile", tok.budi], ["PUT", "/admin/settings", tok.admin], ["POST", "/admin/products", tok.admin],
    ["POST", "/admin/vouchers", tok.admin], ["POST", "/payments/midtrans/notification"],
  ];
  for (const [m, p, token] of endpoints) {
    for (const v of weird) {
      for (const body of [v, { email: v, password: v, name: v, product_code: v, mode: v, prompt: v, code: v, price: v, order_id: v }]) {
        const r = await api(m, p, { token, raw: JSON.stringify(body) });
        assert.ok(r.status < 500, `${m} ${p} body=${JSON.stringify(body)} → ${r.status} ${JSON.stringify(r.data)}`);
      }
    }
  }
});

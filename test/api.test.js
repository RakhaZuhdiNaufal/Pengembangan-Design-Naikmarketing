// Uji alur utama API terhadap database TEST (Midtrans disimulasikan, tidak ada request keluar).
// Jalankan: npm test   (butuh MySQL hidup & database design_naikmarketing_test)
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";

const TEST_DB = process.env.TEST_DATABASE_URL || "mysql://root:@localhost:3306/design_naikmarketing_test";
process.env.DATABASE_URL = TEST_DB;
process.env.MIDTRANS_SERVER_KEY = "SB-Mid-server-TESTKEY";
process.env.MIDTRANS_CLIENT_KEY = "SB-Mid-client-TESTKEY";
process.env.MIDTRANS_IS_PRODUCTION = "false";
process.env.SMTP_HOST = "";
process.env.NODE_ENV = "test";

execSync("npx prisma migrate deploy", { env: process.env, stdio: "ignore" });

const { createApp } = await import("../src/app.js");
const { prisma } = await import("../src/lib/prisma.js");
const { checkedFetch } = await import("./spec.js");
const bcrypt = (await import("bcryptjs")).default;

// ---- Simulasi Midtrans ----
const realFetch = checkedFetch; // jawaban API dicocokkan dengan dokumentasi Swagger
const midtransStatus = new Map(); // order_id -> payload status
let snapCalls = 0;
globalThis.fetch = async (url, init) => {
  const u = String(url);
  if (u.includes("midtrans.com")) {
    if (u.includes("/snap/v1/transactions")) {
      snapCalls++;
      const body = JSON.parse(init.body);
      return Response.json({ token: `snap-${body.transaction_details.order_id}`, redirect_url: "https://app.sandbox.midtrans.com/snap/v4/x" }, { status: 201 });
    }
    const m = u.match(/\/v2\/([^/]+)\/status/);
    if (m) {
      const s = midtransStatus.get(decodeURIComponent(m[1]));
      return s ? Response.json(s) : Response.json({ status_code: "404", status_message: "Transaction doesn't exist." }, { status: 404 });
    }
  }
  return realFetch(url, init);
};

// Tangkap email dev (console.log) untuk mengambil link reset password.
const mailLog = [];
const origLog = console.log;
console.log = (...a) => {
  if (String(a[0]).startsWith("[mail:dev]")) mailLog.push(a.join(" "));
  else origLog(...a);
};

let server, base;
const sign = (o, code, gross) => createHash("sha512").update(`${o}${code}${gross}${process.env.MIDTRANS_SERVER_KEY}`).digest("hex");

async function api(method, path, { token, body } = {}) {
  const res = await realFetch(base + path, {
    method,
    headers: { "Content-Type": "application/json", Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, data: await res.json() };
}

// Kode OTP terakhir yang dikirim ke sebuah email.
const lastOtp = (email) => mailLog.filter((m) => m.includes(`ke=${email} | Kode verifikasi`)).at(-1).match(/kamu: (\d{6})/)[1];

async function registerVerified(opts) {
  const reg = await api("POST", "/register", opts);
  const v = await api("POST", "/email/verify-otp", { token: reg.data.access_token, body: { otp: lastOtp(reg.data.user.email) } });
  assert.equal(v.status, 200);
  return reg;
}

function notify(orderCode, status, gross = "99000.00", extra = {}) {
  const payload = {
    order_id: orderCode,
    status_code: status === "settlement" ? "200" : "201",
    gross_amount: gross,
    transaction_status: status,
    payment_type: "qris",
    transaction_id: "trx-" + orderCode,
    ...extra,
  };
  payload.signature_key = sign(payload.order_id, payload.status_code, payload.gross_amount);
  return payload;
}

before(async () => {
  // Kosongkan tabel (urutan mengikuti relasi)
  await prisma.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS=0");
  for (const t of ["support_messages", "uploads", "generation_assets", "generations", "notifications", "invoices", "subscriptions", "plan_orders", "usage_ledger", "sessions", "affiliate_commissions", "payment_notifications", "orders", "prompt_histories", "access_tokens", "password_resets", "email_verifications", "affiliates", "vouchers", "products", "app_settings", "users"]) {
    await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${t}`);
  }
  await prisma.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS=1");
  await prisma.product.create({ data: { code: "regular", name: "Akses Selamanya", price: 99000, strikePrice: 700000 } });
  await prisma.user.create({ data: { name: "Admin", email: "admin@test.local", password: await bcrypt.hash("adminpass123", 4), role: "admin", status: "active" } });

  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  server?.close();
  await prisma.$disconnect();
  console.log = origLog;
});

const state = {};

test("register membuat akun belum aktif + token", async () => {
  const r = await api("POST", "/register", { body: { name: "Budi", email: "Budi@Mail.com", password: "rahasia123", password_confirmation: "rahasia123" } });
  assert.equal(r.status, 201);
  assert.ok(r.data.access_token);
  assert.equal(r.data.user.email, "budi@mail.com");
  assert.equal(r.data.user.status, "inactive");
  const dup = await api("POST", "/register", { body: { name: "Budi", email: "budi@mail.com", password: "rahasia123" } });
  assert.equal(dup.status, 409);
});

test("login sesuai kontrak frontend: { access_token, user.email } / { message }", async () => {
  const bad = await api("POST", "/login", { body: { email: "budi@mail.com", password: "salahsalah" } });
  assert.equal(bad.status, 401);
  assert.ok(bad.data.message);
  const ok = await api("POST", "/login", { body: { email: "budi@mail.com", password: "rahasia123" } });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.user.email, "budi@mail.com");
  state.token = ok.data.access_token;
  const prof = await api("GET", "/user-profile", { token: state.token });
  assert.equal(prof.status, 200);
  assert.equal(prof.data.user.is_active, false);
  assert.equal((await api("GET", "/user-profile", { token: "ngawur" })).status, 401);
});

test("studio terkunci sebelum bayar (402)", async () => {
  const r = await api("GET", "/histories", { token: state.token });
  assert.equal(r.status, 402);
  assert.equal(r.data.code, "PAYMENT_REQUIRED");
});

test("OTP: checkout ditolak sebelum verifikasi, kode salah ditolak, kode benar diterima", async () => {
  const body = { product_code: "regular" };
  const blocked = await api("POST", "/checkout", { token: state.token, body });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.data.code, "EMAIL_NOT_VERIFIED");

  const otp = lastOtp("budi@mail.com");
  const wrong = await api("POST", "/email/verify-otp", { token: state.token, body: { otp: otp === "000000" ? "111111" : "000000" } });
  assert.equal(wrong.status, 400);
  assert.equal(wrong.data.code, "OTP_INVALID");

  const ok = await api("POST", "/email/verify-otp", { token: state.token, body: { otp } });
  assert.equal(ok.status, 200);
  assert.ok(ok.data.user.email_verified_at);
  assert.deepEqual([ok.data.user.status, ok.data.user.is_active], ["active", true]);
  // Akun aktif saja belum cukup: studio di API lama tetap menunggu pembayaran.
  assert.equal((await api("GET", "/histories", { token: state.token })).data.code, "PAYMENT_REQUIRED");
  assert.equal(await prisma.emailVerification.count({ where: { userId: ok.data.user.id } }), 0);
  assert.equal((await api("POST", "/email/resend-otp", { token: state.token })).status, 409);
});

test("OTP: jeda kirim ulang, kode lama hangus, kedaluwarsa, batas per jam", async () => {
  const reg = await api("POST", "/register", { body: { name: "Tari", email: "tari@mail.com", password: "rahasia123" } });
  const token = reg.data.access_token;
  const userId = reg.data.user.id;
  const verify = (otp) => api("POST", "/email/verify-otp", { token, body: { otp } });
  const resend = () => api("POST", "/email/resend-otp", { token });
  const age = (ms) => prisma.emailVerification.updateMany({ where: { userId }, data: { createdAt: new Date(Date.now() - ms) } });

  const soon = await resend();
  assert.equal(soon.status, 429);
  assert.ok(soon.data.retry_after > 0 && soon.data.retry_after <= 60);

  const first = lastOtp("tari@mail.com");
  await age(61_000);
  assert.equal((await resend()).data.code, "SMTP_NOT_CONFIGURED");
  const second = lastOtp("tari@mail.com");
  if (first !== second) assert.equal((await verify(first)).data.code, "OTP_INVALID");

  await prisma.emailVerification.updateMany({ where: { userId }, data: { expiresAt: new Date(Date.now() - 1000) } });
  assert.equal((await verify(second)).data.code, "OTP_EXPIRED");

  for (let i = 0; i < 3; i++) {
    await age(61_000);
    assert.equal((await resend()).data.code, "SMTP_NOT_CONFIGURED");
  }
  await age(61_000);
  const capped = await resend(); // kode ke-6 dalam satu jam
  assert.equal(capped.status, 429);
  assert.ok(capped.data.retry_after > 60);
});

test("OTP: maksimal 5 percobaan walau dikirim bersamaan", async () => {
  const reg = await api("POST", "/register", { body: { name: "Bram", email: "bram@mail.com", password: "rahasia123" } });
  const token = reg.data.access_token;
  const otp = lastOtp("bram@mail.com");
  const wrong = otp === "000000" ? "111111" : "000000";
  const res = await Promise.all(Array.from({ length: 12 }, () => api("POST", "/email/verify-otp", { token, body: { otp: wrong } })));
  assert.equal(res.filter((r) => r.data.code === "OTP_INVALID").length, 5);
  assert.equal(res.filter((r) => r.data.code === "OTP_LOCKED").length, 7);
  assert.equal((await api("POST", "/email/verify-otp", { token, body: { otp } })).data.code, "OTP_LOCKED"); // kode benar pun terkunci
});


test("checkout membuat order + snap token, klik ulang memakai order yang sama", async () => {
  const r = await api("POST", "/checkout", { token: state.token, body: { product_code: "regular" } });
  assert.equal(r.status, 201);
  assert.equal(r.data.status, "pending");
  assert.equal(r.data.total, 99000);
  assert.ok(r.data.snap_token);
  assert.equal(r.data.client_key, "SB-Mid-client-TESTKEY");
  state.order = r.data.order_code;
  const again = await api("POST", "/checkout", { token: state.token, body: { product_code: "regular" } });
  assert.equal(again.data.order_code, state.order);
  assert.equal(again.data.reused, true);
  assert.equal(snapCalls, 1);
});

test("webhook: signature palsu ditolak", async () => {
  const p = notify(state.order, "settlement");
  p.signature_key = "0".repeat(128);
  const r = await api("POST", "/payments/midtrans/notification", { body: p });
  assert.equal(r.status, 403);
  const o = await prisma.order.findUnique({ where: { orderCode: state.order } });
  assert.equal(o.status, "pending");
});

test("webhook: nominal tidak cocok tidak mengaktifkan akun", async () => {
  const p = notify(state.order, "settlement", "1000.00");
  midtransStatus.set(state.order, p);
  const r = await api("POST", "/payments/midtrans/notification", { body: p });
  assert.equal(r.status, 200);
  const o = await prisma.order.findUnique({ where: { orderCode: state.order } });
  assert.equal(o.status, "pending");
});

test("webhook settlement → order paid, idempoten", async () => {
  const p = notify(state.order, "settlement");
  midtransStatus.set(state.order, p);
  for (let i = 0; i < 2; i++) {
    const r = await api("POST", "/payments/midtrans/notification", { body: p });
    assert.equal(r.status, 200);
    assert.equal(r.data.status, "paid");
  }
  const st = await api("GET", `/orders/${state.order}`, { token: state.token });
  assert.equal(st.data.status, "paid");
  assert.equal(st.data.payment_type, "qris");
  assert.equal(st.data.account_status, "active");
  assert.equal(mailLog.filter((m) => m.includes("Pembayaran berhasil")).length, 1);
  const again = await api("POST", "/checkout", { token: state.token, body: { product_code: "regular" } });
  assert.equal(again.status, 409);
});

test("GET /orders/:code menyinkronkan status pending dari API Midtrans (tanpa webhook)", async () => {
  const reg = await registerVerified({ body: { name: "Sinta", email: "sinta@mail.com", password: "rahasia123" } });
  const co = await api("POST", "/checkout", { token: reg.data.access_token, body: { product_code: "regular" } });
  midtransStatus.set(co.data.order_code, notify(co.data.order_code, "settlement"));
  const st = await api("GET", `/orders/${co.data.order_code}`, { token: reg.data.access_token });
  assert.equal(st.data.status, "paid");
  assert.equal(st.data.account_status, "active");
});

test("webhook: signature beda (Server Key berizin terbatas) tetap diproses lewat API status", async () => {
  const reg = await registerVerified({ body: { name: "Yoga", email: "yoga@mail.com", password: "rahasia123" } });
  const co = await api("POST", "/checkout", { token: reg.data.access_token, body: { product_code: "regular" } });
  const p = notify(co.data.order_code, "settlement");
  p.signature_key = "f".repeat(128); // signature dihitung Midtrans dari key lain
  midtransStatus.set(co.data.order_code, { ...p });
  const r = await api("POST", "/payments/midtrans/notification", { body: p });
  assert.equal(r.status, 200);
  assert.equal(r.data.status, "paid");
  // Payload palsu "settlement" tidak berpengaruh kalau API status Midtrans bilang masih pending
  const co2 = await registerVerified({ body: { name: "Palsu", email: "palsu@mail.com", password: "rahasia123" } });
  const o2 = await api("POST", "/checkout", { token: co2.data.access_token, body: { product_code: "regular" } });
  midtransStatus.set(o2.data.order_code, { order_id: o2.data.order_code, transaction_status: "pending", gross_amount: "99000.00" });
  const fake = { ...notify(o2.data.order_code, "settlement"), signature_key: "0".repeat(128) };
  await api("POST", "/payments/midtrans/notification", { body: fake });
  assert.equal((await prisma.order.findUnique({ where: { orderCode: o2.data.order_code } })).status, "pending");
});

test("riwayat prompt: simpan, daftar, import, hapus", async () => {
  const add = await api("POST", "/histories", { token: state.token, body: { mode: "banner", label: "Promo", primaryColor: "#ef4444", prompt: "{...}", snapshot: { a: 1 } } });
  assert.equal(add.status, 201);
  const bad = await api("POST", "/histories", { token: state.token, body: { mode: "ngawur", prompt: "x" } });
  assert.equal(bad.status, 400);
  const imp = await api("POST", "/histories/import", {
    token: state.token,
    body: [{ id: "x1", ts: Date.now() - 1000, mode: "carousel", label: "Lama", prompt: "p", snapshot: {} }],
  });
  assert.equal(imp.data.imported, 1);
  const list = await api("GET", "/histories", { token: state.token });
  assert.equal(list.data.meta.total, 2);
  assert.equal(list.data.data[0].mode, "banner");
  const del = await api("DELETE", `/histories/${add.data.id}`, { token: state.token });
  assert.equal(del.status, 200);
});

test("affiliate: komisi tercatat saat referral membayar", async () => {
  const join = await api("POST", "/affiliate/join", { token: state.token });
  assert.equal(join.status, 201);
  const ref = join.data.code;
  const reg = await registerVerified({ body: { name: "Rani", email: "rani@mail.com", password: "rahasia123", ref } });
  const co = await api("POST", "/checkout", { token: reg.data.access_token, body: { product_code: "regular" } });
  const p = notify(co.data.order_code, "settlement");
  midtransStatus.set(co.data.order_code, p);
  await api("POST", "/payments/midtrans/notification", { body: p });
  const me = await api("GET", "/affiliate/me", { token: state.token });
  assert.equal(me.data.referrals, 1);
  assert.equal(me.data.commissions.pending.count, 1);
  assert.equal(me.data.commissions.pending.amount, 63000);
});

test("voucher diskon dihitung di server", async () => {
  await prisma.voucher.create({ data: { code: "HEMAT50", type: "percent", value: 50, quota: 10 } });
  const reg = await registerVerified({ body: { name: "Dodi", email: "dodi@mail.com", password: "rahasia123" } });
  const chk = await api("POST", "/vouchers/check", { token: reg.data.access_token, body: { product_code: "regular", voucher_code: "hemat50" } });
  assert.equal(chk.data.total, 49500);
  const co = await api("POST", "/checkout", { token: reg.data.access_token, body: { product_code: "regular", voucher_code: "HEMAT50" } });
  assert.equal(co.data.total, 49500);
  const p = notify(co.data.order_code, "settlement", "49500.00");
  midtransStatus.set(co.data.order_code, p);
  await api("POST", "/payments/midtrans/notification", { body: p });
  const v = await prisma.voucher.findUnique({ where: { code: "HEMAT50" } });
  assert.equal(v.used, 1);
});

test("lupa password → reset → login dengan password baru", async () => {
  const f = await api("POST", "/forgot-password", { body: { email: "budi@mail.com" } });
  assert.equal(f.data.code, "SMTP_NOT_CONFIGURED"); // tanpa SMTP tautannya hanya di console
  const token = mailLog.at(-1).match(/token=([a-f0-9]+)/)[1];
  const rs = await api("POST", "/reset-password", { body: { token, password: "baru12345", password_confirmation: "baru12345" } });
  assert.equal(rs.status, 200);
  assert.equal((await api("GET", "/user-profile", { token: state.token })).status, 401); // sesi lama dicabut
  const ok = await api("POST", "/login", { body: { email: "budi@mail.com", password: "baru12345" } });
  assert.equal(ok.status, 200);
  state.token = ok.data.access_token;
});

test("ganti password & logout mencabut token", async () => {
  const cp = await api("POST", "/change-password", {
    token: state.token,
    body: { current_password: "baru12345", new_password: "lagi12345", new_password_confirmation: "lagi12345" },
  });
  assert.equal(cp.status, 200);
  const out = await api("POST", "/logout", { token: state.token });
  assert.equal(out.status, 200);
  assert.equal((await api("GET", "/user-profile", { token: state.token })).status, 401);
});

test("admin: statistik & hak akses", async () => {
  const login = await api("POST", "/login", { body: { email: "admin@test.local", password: "adminpass123" } });
  const stats = await api("GET", "/admin/stats", { token: login.data.access_token });
  assert.equal(stats.status, 200);
  assert.equal(stats.data.paid_orders, 5);
  assert.equal(stats.data.revenue, 99000 * 4 + 49500);
  const user = await api("POST", "/login", { body: { email: "sinta@mail.com", password: "rahasia123" } });
  assert.equal((await api("GET", "/admin/stats", { token: user.data.access_token })).status, 403);
});

test("config publik berisi harga dari DB & client key Midtrans", async () => {
  const c = await api("GET", "/config");
  assert.equal(c.data.price, 99000);
  assert.equal(c.data.midtrans.clientKey, "SB-Mid-client-TESTKEY");
  const rp = await api("GET", "/recent-purchases");
  assert.ok(rp.data.data[0].email.includes("*****@"));
});

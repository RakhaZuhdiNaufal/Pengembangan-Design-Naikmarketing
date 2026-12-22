// Uji /api/v1 terhadap database TEST (Midtrans disimulasikan, tidak ada request keluar).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || "mysql://root:@localhost:3306/design_naikmarketing_test";
process.env.MIDTRANS_SERVER_KEY = "SB-Mid-server-TESTKEY";
process.env.MIDTRANS_CLIENT_KEY = "SB-Mid-client-TESTKEY";
process.env.MIDTRANS_IS_PRODUCTION = "false";
process.env.SMTP_HOST = "";
process.env.NODE_ENV = "test";
execSync("npx prisma migrate deploy", { env: process.env, stdio: "ignore" });

const { createApp } = await import("../src/app.js");
const { prisma } = await import("../src/lib/prisma.js");

const DAY = 24 * 60 * 60 * 1000;
const realFetch = globalThis.fetch;
const midtrans = new Map(); // order_id -> status transaksi
const cancelled = [];
globalThis.fetch = async (url, init) => {
  const u = String(url);
  if (!u.includes("midtrans.com")) return realFetch(url, init);
  if (u.includes("/snap/v1/transactions")) {
    const id = JSON.parse(init.body).transaction_details.order_id;
    return Response.json({ token: `snap-${id}`, redirect_url: "https://app.sandbox.midtrans.com/x" }, { status: 201 });
  }
  const [, id, action] = u.match(/\/v2\/([^/]+)\/(status|cancel)/);
  if (action === "cancel") cancelled.push(id);
  return Response.json(midtrans.get(id) ?? { status_code: "404" });
};

const mails = [];
const log = console.log;
console.log = (...a) => (String(a[0]).startsWith("[mail:dev]") ? mails.push(a[0]) : log(...a));

let server, base;

// Satu klien = satu browser: menyimpan cookie dan access token sendiri.
function client() {
  const c = { token: null, cookie: null };
  c.call = async (method, path, body) => {
    const res = await realFetch(`${base}/api/v1${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(c.token ? { Authorization: `Bearer ${c.token}` } : {}),
        ...(c.cookie ? { Cookie: c.cookie } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.get("set-cookie");
    if (set) [c.cookie, c.rawCookie] = [set.split(";")[0], set];
    if (!res.headers.get("content-type")?.includes("json")) return { status: res.status, headers: res.headers, raw: Buffer.from(await res.arrayBuffer()) };
    const json = await res.json();
    assert.equal(json.success, res.status < 400);
    return { status: res.status, ...json };
  };
  c.login = async (email, password = "Rahasia123") => {
    const r = await c.call("POST", "/auth/login", { email, password });
    if (r.success) c.token = r.data.access_token;
    return r;
  };
  return c;
}

const otpFor = (email) => mails.filter((m) => m.includes(`ke=${email} | Kode verifikasi`)).at(-1).match(/kamu: (\d{6})/)[1];
let seq = 0;
async function newUser() {
  const email = `user${++seq}@v1.test`;
  const c = client();
  await c.call("POST", "/auth/register", { name: "Budi Santoso", email, password: "Rahasia123" });
  await c.call("POST", "/auth/verify-email", { email, otp: otpFor(email) });
  await c.login(email);
  c.email = email;
  c.id = (await prisma.user.findUnique({ where: { email } })).id;
  return c;
}

const paidStatus = (code, total, status = "settlement") => ({
  order_id: code, status_code: "200", gross_amount: `${total}.00`, transaction_status: status, payment_type: "qris", transaction_id: `trx-${code}`,
});
async function webhook(payload) {
  const signature_key = createHash("sha512").update(`${payload.order_id}${payload.status_code}${payload.gross_amount}SB-Mid-server-TESTKEY`).digest("hex");
  midtrans.set(payload.order_id, payload);
  const res = await realFetch(`${base}/api/payments/midtrans/notification`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...payload, signature_key }),
  });
  return { http: res.status, ...(await res.json()) };
}
async function buy(c, slug, total) {
  const { data } = await c.call("POST", "/billing/checkout", { plan_slug: slug });
  await webhook(paidStatus(data.order_number, total));
  return data.order_number;
}

before(async () => {
  await prisma.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS=0");
  for (const t of ["invoices", "subscriptions", "plan_orders", "usage_ledger", "access_tokens", "sessions", "prompt_histories", "email_verifications", "password_resets", "payment_notifications", "users"]) {
    await prisma.$executeRawUnsafe(`DELETE FROM \`${t}\``);
  }
  await prisma.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS=1");
  await new Promise((ok) => (server = createApp().listen(0, ok)));
  base = `http://localhost:${server.address().port}`;
});
after(async () => {
  server.close();
  await prisma.$disconnect();
});

test("daftar → verifikasi → masuk → plan Free", async () => {
  const c = client();
  const body = { name: "Baru", email: "baru@v1.test", password: "Rahasia123" };
  assert.equal((await c.call("POST", "/auth/register", body)).status, 201);
  assert.equal((await c.call("POST", "/auth/register", body)).error.code, "CONFLICT");
  assert.equal((await c.login(body.email)).error.code, "EMAIL_NOT_VERIFIED");
  assert.equal((await c.call("POST", "/auth/resend-verification", { email: body.email })).error.code, "OTP_COOLDOWN");
  const otp = otpFor(body.email);
  const wrong = otp === "000000" ? "111111" : "000000";
  assert.equal((await c.call("POST", "/auth/verify-email", { email: body.email, otp: wrong })).error.code, "OTP_INVALID");
  assert.equal((await c.call("POST", "/auth/verify-email", { email: body.email, otp })).status, 200);
  assert.equal((await c.call("POST", "/auth/verify-email", { email: body.email, otp })).error.code, "OTP_EXPIRED");
  assert.equal((await c.login(body.email, "Salah12345")).error.code, "UNAUTHENTICATED");
  const login = await c.login(body.email);
  assert.equal(login.data.expires_in, 900);
  const me = await c.call("GET", "/auth/me");
  assert.equal(me.data.plan.slug, "free");
  assert.deepEqual(me.data.quota, { images_left: 5, tokens_left: 5000, daily_images_left: 2 });
  assert.equal(JSON.stringify(me).includes("password"), false);
});

test("cookie refresh: httpOnly, dirotasi, dan pemakaian ulang menutup sesi", async () => {
  const c = await newUser();
  assert.match(c.rawCookie, /HttpOnly/);
  assert.match(c.rawCookie, /SameSite=Lax/);
  const old = c.cookie;
  const r1 = await c.call("POST", "/auth/refresh");
  assert.equal(r1.status, 200);
  assert.notEqual(c.cookie, old);
  // Dalam 30 detik token lama masih diterima (respons hilang di jalan).
  const late = client();
  late.cookie = old;
  assert.equal((await late.call("POST", "/auth/refresh")).status, 200);
  // Lewat dari itu: sesi ditutup, termasuk access token-nya.
  await prisma.session.updateMany({ where: { userId: c.id }, data: { lastUsedAt: new Date(Date.now() - 60_000) } });
  const thief = client();
  thief.cookie = old;
  assert.equal((await thief.call("POST", "/auth/refresh")).status, 401);
  assert.equal((await late.call("POST", "/auth/refresh")).status, 401);
  assert.equal((await c.call("GET", "/auth/me")).status, 401);
});

test("refresh bersamaan dengan cookie yang sama tidak mengeluarkan user", async () => {
  const c = await newUser();
  const results = await Promise.all([1, 2].map(() => {
    const tab = client();
    tab.cookie = c.cookie;
    return tab.call("POST", "/auth/refresh");
  }));
  assert.deepEqual(results.map((r) => r.status), [200, 200]);
});

test("access token kedaluwarsa → 401, token API lama ditolak", async () => {
  const c = await newUser();
  await prisma.accessToken.updateMany({ where: { userId: c.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
  assert.equal((await c.call("GET", "/auth/me")).status, 401);
  c.token = (await c.call("POST", "/auth/refresh")).data.access_token;
  assert.equal((await c.call("GET", "/auth/me")).status, 200);
  const legacy = await realFetch(`${base}/api/login`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: c.email, password: "Rahasia123" }),
  }).then((r) => r.json());
  c.token = legacy.access_token;
  assert.equal((await c.call("GET", "/auth/me")).status, 401);
});

test("ganti password, daftar sesi, logout, dan akun diblokir", async () => {
  const c = await newUser();
  const other = client();
  await other.login(c.email);
  const sessions = (await c.call("GET", "/me/sessions")).data;
  assert.equal(sessions.length, 2);
  assert.equal(sessions.filter((x) => x.is_current).length, 1);
  assert.equal((await c.call("PATCH", "/me/password", { current_password: "Salah12345", new_password: "Baru12345" })).status, 400);
  assert.equal((await c.call("PATCH", "/me/password", { current_password: "Rahasia123", new_password: "Baru12345" })).status, 200);
  assert.equal((await other.call("GET", "/auth/me")).status, 401);
  assert.equal((await other.call("POST", "/auth/refresh")).status, 401);
  assert.equal((await c.call("PATCH", "/me", { name: "Budi Baru" })).data.name, "Budi Baru");
  assert.equal((await c.call("POST", "/auth/refresh")).status, 200);
  assert.equal((await c.call("POST", "/auth/logout")).status, 200);
  assert.equal((await c.call("GET", "/auth/me")).status, 401);
  await c.login(c.email, "Baru12345");
  await prisma.user.update({ where: { id: c.id }, data: { status: "suspended" } });
  assert.equal((await c.call("GET", "/auth/me")).status, 403);
  assert.equal((await c.call("POST", "/auth/refresh")).status, 403);
});

test("lupa password → reset menutup semua sesi", async () => {
  const c = await newUser();
  await c.call("POST", "/auth/forgot-password", { email: c.email });
  await new Promise((r) => setTimeout(r, 50));
  const token = mails.filter((m) => m.includes(`ke=${c.email} | Reset`)).at(-1).match(/token=([a-f0-9]{64})/)[1];
  assert.equal((await c.call("POST", "/auth/reset-password", { token, password: "Reset12345" })).status, 200);
  assert.equal((await c.call("POST", "/auth/refresh")).status, 401);
  assert.equal((await c.call("POST", "/auth/reset-password", { token, password: "Lagi12345" })).status, 400);
  assert.equal((await c.login(c.email, "Reset12345")).status, 200);
});

test("request bersamaan hanya memberi plan Free sekali", async () => {
  const c = await newUser();
  await prisma.subscription.deleteMany({ where: { userId: c.id } });
  await prisma.usageLedger.deleteMany({ where: { userId: c.id } });
  const all = await Promise.all(["/auth/me", "/usage/summary", "/billing/subscription", "/usage/summary"].map((p) => c.call("GET", p)));
  assert.ok(all.every((r) => r.status === 200));
  assert.equal(await prisma.usageLedger.count({ where: { userId: c.id } }), 1);
});

test("bayar plan: aktif setelah lunas, kuota & invoice sekali saja", async () => {
  const c = await newUser();
  const plans = (await c.call("GET", "/public/plans")).data;
  assert.deepEqual(plans.map((p) => p.slug), ["free", "starter", "pro", "business"]);
  assert.equal((await c.call("POST", "/billing/checkout", { plan_slug: "free" })).error.code, "NOT_FOUND");
  const { order_number, snap_token } = (await c.call("POST", "/billing/checkout", { plan_slug: "starter" })).data;
  assert.equal(snap_token, `snap-${order_number}`);
  assert.equal((await c.call("POST", "/billing/checkout", { plan_slug: "starter" })).data.order_number, order_number);
  assert.equal((await c.call("GET", "/billing/subscription")).data.plan.slug, "free");

  await webhook(paidStatus(order_number, 1000)); // nominal salah
  assert.equal((await c.call("GET", "/billing/subscription")).data.plan.slug, "free");

  const paid = paidStatus(order_number, 99000);
  const hooks = await Promise.all([webhook(paid), webhook(paid), webhook(paid)]);
  assert.ok(hooks.every((h) => h.http === 200 && h.status === "paid"));
  assert.equal((await c.call("GET", "/billing/subscription")).data.plan.slug, "starter");
  const usage = (await c.call("GET", "/usage/summary")).data;
  assert.equal(usage.images_left, 50);
  assert.equal(usage.daily_image_limit, 10);
  const invoices = await c.call("GET", "/billing/invoices?page=1&limit=10&sort=-created_at");
  assert.equal(invoices.meta.total, 1);
  assert.match(invoices.data[0].invoice_number, /^INV\/\d{4}\/\d{2}\/\d{5}$/);
  assert.equal(invoices.data[0].total, 99000);
  const order = (await c.call("GET", `/billing/orders/${order_number}`)).data;
  assert.deepEqual([order.status, order.payment_type, order.plan.name], ["paid", "qris", "Starter"]);
});

test("invoice: PDF asli, dan milik orang lain tidak bisa dibuka", async () => {
  const [c, other] = [await newUser(), await newUser()];
  const order = await buy(c, "pro", 249000);
  const { id } = (await c.call("GET", "/billing/invoices")).data[0];
  const pdf = await c.call("GET", `/billing/invoices/${id}/pdf`);
  assert.equal(pdf.headers.get("content-type"), "application/pdf");
  assert.match(pdf.headers.get("content-disposition"), /INV-\d{4}-\d{2}-\d{5}\.pdf/);
  assert.equal(pdf.raw.subarray(0, 5).toString(), "%PDF-");
  assert.equal(pdf.raw.toString("latin1").match(/\/Type \/Page\b/g).length, 1);
  for (const path of [`/billing/invoices/${id}`, `/billing/invoices/${id}/pdf`, `/billing/orders/${order}`]) {
    assert.equal((await other.call("GET", path)).status, 404, path);
  }
  assert.equal((await other.call("POST", `/billing/orders/${order}/cancel`)).status, 404);
});

test("order pending disinkronkan dari Midtrans tanpa webhook", async () => {
  const c = await newUser();
  const { order_number } = (await c.call("POST", "/billing/checkout", { plan_slug: "starter" })).data;
  assert.equal((await c.call("GET", `/billing/orders/${order_number}`)).data.status, "pending");
  midtrans.set(order_number, paidStatus(order_number, 99000));
  assert.equal((await c.call("GET", `/billing/orders/${order_number}`)).data.status, "paid");
});

test("batal: order dibatalkan, tapi uang yang terlanjur masuk tetap diproses", async () => {
  const c = await newUser();
  const { order_number } = (await c.call("POST", "/billing/checkout", { plan_slug: "starter" })).data;
  assert.equal((await c.call("POST", `/billing/orders/${order_number}/cancel`)).data.status, "cancelled");
  assert.ok(cancelled.includes(order_number));
  assert.equal((await c.call("POST", `/billing/orders/${order_number}/cancel`)).error.code, "CONFLICT");
  await webhook(paidStatus(order_number, 99000));
  assert.equal((await c.call("GET", "/billing/subscription")).data.plan.slug, "starter");
});

test("upgrade membawa sisa kuota; refund mengembalikan ke Free", async () => {
  const c = await newUser();
  await buy(c, "starter", 99000);
  await prisma.subscription.update({ where: { userId: c.id }, data: { imagesUsed: 20 } });
  const pro = await buy(c, "pro", 249000);
  assert.equal((await c.call("GET", "/usage/summary")).data.image_quota, 180);
  await webhook(paidStatus(pro, 249000, "refund"));
  assert.equal((await c.call("GET", "/billing/subscription")).data.plan.slug, "free");
  assert.equal((await c.call("GET", "/usage/summary")).data.images_left, 5);
  // Notifikasi lunas yang datang terlambat tidak menghidupkan plan lagi.
  await webhook(paidStatus(pro, 249000));
  assert.equal((await c.call("GET", "/billing/subscription")).data.plan.slug, "free");
});

test("masa aktif habis: tenggang 3 hari, lalu kembali ke Free", async () => {
  const c = await newUser();
  await buy(c, "starter", 99000);
  const setEnd = (ago) => prisma.subscription.update({ where: { userId: c.id }, data: { periodEnd: new Date(Date.now() - ago) } });
  await setEnd(DAY);
  const grace = (await c.call("GET", "/billing/subscription")).data;
  assert.deepEqual([grace.status, grace.plan.slug], ["grace", "starter"]);
  assert.ok(Date.parse(grace.grace_until) > Date.now());
  await setEnd(3 * DAY + 1000);
  const back = (await c.call("GET", "/billing/subscription")).data;
  assert.deepEqual([back.status, back.plan.slug, back.grace_until], ["active", "free", null]);
  const ledger = (await c.call("GET", "/usage/history")).data;
  assert.ok(ledger.some((l) => l.type === "expire" && l.images === -50));
});

test("perkiraan kuota", async () => {
  const c = await newUser();
  const get = async (q) => (await c.call("GET", `/usage/estimate?${new URLSearchParams(q)}`)).data;
  assert.deepEqual(await get({ service: "banner", type: "image", quality: "low", size: "1024x1024", n: 1 }), { images: 1, tokens: 572, sufficient: true });
  const high = await get({ type: "image", quality: "high", size: "1024x1536", n: 1 });
  assert.deepEqual([high.sufficient, high.tokens], [false, 6540]);
  assert.match((await get({ type: "image", quality: "low", size: "1024x1024", n: 3 })).reason, /Batas harian/);
  assert.equal((await get({ type: "text" })).tokens, 1100);
  await prisma.usageLedger.create({ data: { userId: c.id, type: "reserve", images: -2, tokens: -500 } });
  assert.equal((await c.call("GET", "/usage/summary")).data.daily_images_left, 0);
});

test("riwayat: simpan, cari, impor sekali, hapus, terpisah per user", async () => {
  const [c, other] = [await newUser(), await newUser()];
  const item = { service: "banner", title: "Promo Kopi", prompt: "p", form_state: { primaryColor: "#ff0000" } };
  const saved = (await c.call("POST", "/prompt-histories", item)).data;
  assert.deepEqual([saved.service, saved.title, saved.form_state.primaryColor], ["banner", "Promo Kopi", "#ff0000"]);
  assert.equal((await c.call("POST", "/prompt-histories", { ...item, service: "ngawur" })).error.code, "VALIDATION_ERROR");
  const entries = [{ service: "generate", title: "Lama", form_state: {}, prompt: "", created_at: "2023-11-14T22:13:20.000Z" }];
  // Lebih besar dari batas body biasa (2 MB).
  const big = Array.from({ length: 199 }, () => ({ ...entries[0], prompt: "x".repeat(15_000) }));
  assert.equal((await c.call("POST", "/prompt-histories/import", { entries: [...entries, ...big] })).data.imported, 200);
  assert.equal((await c.call("POST", "/prompt-histories/import", { entries })).error.code, "CONFLICT");
  const list = await c.call("GET", "/prompt-histories?page=1&limit=30");
  assert.deepEqual(list.meta, { page: 1, limit: 30, total: 201, total_pages: 7 });
  assert.equal(list.data[0].id, saved.id);
  assert.equal((await c.call("GET", "/prompt-histories?search=kopi")).meta.total, 1);
  assert.equal((await c.call("GET", "/prompt-histories?service=generate")).meta.total, 200);
  assert.equal((await other.call("DELETE", `/prompt-histories/${saved.id}`)).status, 404);
  assert.equal((await c.call("DELETE", `/prompt-histories/${saved.id}`)).status, 200);
  assert.equal((await c.call("DELETE", "/prompt-histories")).status, 200);
  assert.equal((await c.call("GET", "/prompt-histories")).meta.total, 0);
});

test("format error seragam, CORS dengan cookie, dan fitur yang belum ada", async () => {
  const c = client();
  assert.equal((await c.call("GET", "/billing/invoices")).error.code, "UNAUTHENTICATED");
  assert.equal((await c.call("POST", "/auth/login", { email: "salah" })).error.details.length > 0, true);
  assert.equal((await c.call("POST", "/generations", {})).status, 501);
  const settings = (await c.call("GET", "/public/settings")).data;
  assert.deepEqual([settings.midtrans_client_key, settings.midtrans_mode], ["SB-Mid-client-TESTKEY", "sandbox"]);
  const { config } = await import("../src/config.js");
  const cors = (origin) => realFetch(`${base}/api/v1/public/plans`, { headers: { Origin: origin } }).then((r) => r.headers);
  assert.equal((await cors(config.corsOrigins[0])).get("access-control-allow-credentials"), "true");
  assert.equal((await cors("https://jahat.example")).get("access-control-allow-origin"), null);
});

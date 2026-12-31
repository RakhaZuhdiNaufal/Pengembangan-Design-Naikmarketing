// Uji /api/v1 terhadap database TEST (Midtrans disimulasikan, tidak ada request keluar).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || "mysql://root:@localhost:3306/design_naikmarketing_test";
process.env.MIDTRANS_SERVER_KEY = "SB-Mid-server-TESTKEY";
process.env.MIDTRANS_CLIENT_KEY = "SB-Mid-client-TESTKEY";
process.env.MIDTRANS_IS_PRODUCTION = "false";
process.env.SMTP_HOST = "";
process.env.OPENAI_API_KEY = "";
process.env.CLOUDFLARE_ACCOUNT_ID = "a".repeat(32);
process.env.CLOUDFLARE_API_TOKEN = "token-tes";
process.env.NODE_ENV = "test";
process.env.UPLOAD_DIR = mkdtempSync(path.join(tmpdir(), "dnm-test-"));
execSync("npx prisma migrate deploy", { env: process.env, stdio: "ignore" });

const { createApp } = await import("../src/app.js");
const { prisma } = await import("../src/lib/prisma.js");
const { checkedFetch } = await import("./spec.js");

const DAY = 24 * 60 * 60 * 1000;
const realFetch = checkedFetch; // jawaban API dicocokkan dengan dokumentasi Swagger
const midtrans = new Map(); // order_id -> status transaksi
const cancelled = [];
const JPG = Buffer.concat([Buffer.from("ffd8ffe0", "hex"), Buffer.alloc(100)]);
const imageOk = () => Response.json({ result: { image: JPG.toString("base64") } });
let makeImage = imageOk; // jawaban Cloudflare, bisa diganti per tes
let makeText;
globalThis.fetch = async (url, init) => {
  const u = String(url);
  if (u.includes("/ai/v1/chat/completions")) return makeText(JSON.parse(init.body));
  if (u.includes("api.cloudflare.com")) return makeImage(init.body);
  if (!u.includes("midtrans.com")) return realFetch(url, init);
  if (u.includes("/snap/v1/transactions")) {
    const body = JSON.parse(init.body);
    const id = body.transaction_details.order_id;
    // Aturan asli Midtrans: jumlah item harus sama dengan gross_amount.
    assert.equal(body.item_details.reduce((sum, i) => sum + i.price * i.quantity, 0), body.transaction_details.gross_amount);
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
  c.call = async (method, path, body, headers = {}) => {
    const res = await realFetch(`${base}/api/v1${path}`, {
      method,
      headers: {
        ...headers,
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
  c.upload = async (path, buf, { field = "file", type = "image/png", name = "foto.png" } = {}) => {
    const form = new FormData();
    form.append(field, new Blob([buf], { type }), name);
    const res = await realFetch(`${base}/api/v1${path}`, { method: "POST", headers: c.token ? { Authorization: `Bearer ${c.token}` } : {}, body: form });
    return { status: res.status, ...(await res.json()) };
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
async function newUser(extra = {}) {
  const email = `user${++seq}@v1.test`;
  const c = client();
  await c.call("POST", "/auth/register", { name: "Budi Santoso", email, password: "Rahasia123", ...extra });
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
  for (const t of ["support_messages", "vouchers", "affiliate_commissions", "affiliates", "orders", "uploads", "generation_assets", "generations", "notifications", "invoices", "subscriptions", "plan_orders", "usage_ledger", "access_tokens", "sessions", "prompt_histories", "email_verifications", "password_resets", "payment_notifications", "users"]) {
    await prisma.$executeRawUnsafe(`DELETE FROM \`${t}\``);
  }
  await prisma.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS=1");
  await new Promise((ok) => (server = createApp().listen(0, ok)));
  base = `http://localhost:${server.address().port}`;
});
after(async () => {
  server.close();
  await prisma.$disconnect();
  rmSync(process.env.UPLOAD_DIR, { recursive: true, force: true });
});

test("daftar → verifikasi → masuk → plan Free", async () => {
  const c = client();
  const body = { name: "Baru", email: "baru@v1.test", password: "Rahasia123" };
  const reg = await c.call("POST", "/auth/register", body);
  assert.equal(reg.status, 201);
  assert.equal(reg.data.email_sent, false); // tanpa SMTP kodenya hanya di console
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

test("notifikasi: dibuat saat lunas, dibaca, dan terpisah per user", async () => {
  const [c, other] = [await newUser(), await newUser()];
  assert.deepEqual((await c.call("GET", "/notifications")).meta, { page: 1, limit: 20, total: 0, total_pages: 0, unread: 0 });
  const order = await buy(c, "starter", 99000);
  await webhook(paidStatus(order, 99000)); // webhook berulang tidak menggandakan
  const list = await c.call("GET", "/notifications?page=1&limit=20");
  assert.deepEqual([list.meta.total, list.meta.unread], [1, 1]);
  const [n] = list.data;
  assert.deepEqual([n.type, n.title, n.body, n.read_at], ["payment", "Pembayaran diterima", "Plan Starter sudah aktif.", null]);

  assert.equal((await other.call("GET", "/notifications")).meta.total, 0);
  assert.equal((await other.call("PATCH", `/notifications/${n.id}/read`)).status, 404);
  assert.equal((await other.call("PATCH", "/notifications/read-all")).status, 200);
  assert.equal((await c.call("GET", "/notifications")).meta.unread, 1);
  assert.equal((await c.call("PATCH", `/notifications/${n.id}/read`)).status, 200);
  const read = await c.call("GET", "/notifications");
  assert.equal(read.meta.unread, 0);
  assert.ok(read.data[0].read_at);
  assert.equal((await client().call("GET", "/notifications")).status, 401);

  await webhook(paidStatus(order, 99000, "refund"));
  await buy(c, "pro", 249000);
  await prisma.subscription.update({ where: { userId: c.id }, data: { periodEnd: new Date(Date.now() - 4 * DAY) } });
  await Promise.all([c.call("GET", "/auth/me"), c.call("GET", "/auth/me")]);
  const all = await c.call("GET", "/notifications");
  assert.deepEqual(all.data.map((x) => x.title), ["Plan berakhir", "Pembayaran diterima", "Pembayaran dikembalikan", "Pembayaran diterima"]);
  assert.equal(all.meta.unread, 3);
  assert.equal((await c.call("PATCH", "/notifications/read-all")).status, 200);
  assert.equal((await c.call("GET", "/notifications")).meta.unread, 0);
});

test("foto profil: tersimpan, bisa dibuka, diganti, dan file palsu ditolak", async () => {
  const c = await newUser();
  const dir = path.join(process.env.UPLOAD_DIR, "avatars");
  const png = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.alloc(100)]);
  const jpg = Buffer.concat([Buffer.from("ffd8ffe0", "hex"), Buffer.alloc(100)]);
  assert.equal((await client().upload("/me/avatar", png)).status, 401);
  assert.equal((await c.call("GET", "/auth/me")).data.avatar_url, null);

  const first = await c.upload("/me/avatar", png, { name: "../../jahat.html" });
  assert.equal(first.status, 200);
  assert.match(first.data.avatar_url, /\/uploads\/avatars\/[a-f0-9]{32}\.png$/);
  assert.equal((await c.call("GET", "/auth/me")).data.avatar_url, first.data.avatar_url);
  const open = (url) => realFetch(base + new URL(url).pathname);
  const file = await open(first.data.avatar_url);
  assert.deepEqual([file.status, file.headers.get("content-type"), file.headers.get("cross-origin-resource-policy")], [200, "image/png", "cross-origin"]);
  assert.deepEqual(Buffer.from(await file.arrayBuffer()), png);

  // Ditolak tanpa mengubah foto yang sekarang.
  const html = await c.upload("/me/avatar", Buffer.from("<script>alert(1)</script>"));
  assert.deepEqual([html.status, html.error.message], [400, "Foto harus JPG, PNG, atau WebP."]);
  assert.equal((await c.upload("/me/avatar", Buffer.concat([png, Buffer.alloc(2 * 1024 * 1024)]))).error.code, "PAYLOAD_TOO_LARGE");
  assert.equal((await c.upload("/me/avatar", png, { field: "lain" })).status, 400);
  assert.equal((await c.call("POST", "/me/avatar", {})).status, 400);
  assert.equal((await c.call("GET", "/auth/me")).data.avatar_url, first.data.avatar_url);

  // Dua unggahan bersamaan: hanya foto terakhir yang tersisa di disk.
  const both = await Promise.all([c.upload("/me/avatar", jpg), c.upload("/me/avatar", jpg)]);
  assert.deepEqual(both.map((r) => r.status), [200, 200]);
  const now = (await c.call("GET", "/auth/me")).data.avatar_url;
  assert.deepEqual(readdirSync(dir), [path.basename(now)]);
  assert.equal((await open(first.data.avatar_url)).status, 404);
});

const wants = (n = 1, options = {}, rest = {}) => ({
  service: "banner", type: "image", input: { brand: "Kopi" }, prompts: Array(n).fill("poster kopi"), upload_ids: [],
  options: { n, quality: "low", aspect_ratio: "1:1", ...options }, ...rest,
});
async function finished(c, id) {
  for (let i = 0; i < 100; i++) {
    const { data } = await c.call("GET", `/generations/${id}`);
    if (!["queued", "processing"].includes(data.status)) return data;
    await new Promise((ok) => setTimeout(ok, 30));
  }
  throw new Error("generate tidak selesai");
}
const quota = async (c) => {
  const { images_left, tokens_left, daily_images_left } = (await c.call("GET", "/usage/summary")).data;
  return [images_left, tokens_left, daily_images_left];
};

test("generate: gambar jadi, kuota terpotong sekali, bisa diunduh dan dihapus", async () => {
  const [c, other] = [await newUser(), await newUser()];
  assert.equal((await client().call("POST", "/generations", wants())).status, 401);
  let sent;
  makeImage = (form) => ((sent = Object.fromEntries(form)), imageOk());
  const key = { "Idempotency-Key": "kunci-1" };
  const twice = await Promise.all([c.call("POST", "/generations", wants(), key), c.call("POST", "/generations", wants(), key)]);
  assert.deepEqual(twice.map((r) => r.status), [202, 202]);
  assert.equal(twice[0].data.id, twice[1].data.id);
  assert.deepEqual([twice[0].data.images_reserved, twice[0].data.quota.images_left], [1, 4]);
  const { id } = twice[0].data;
  const gen = await finished(c, id);
  assert.deepEqual([gen.status, gen.prompt, gen.error, gen.assets.length, gen.total_tokens], ["succeeded", "poster kopi", null, 1, 572]);
  assert.deepEqual(sent, { prompt: "poster kopi", width: "1024", height: "1024" });
  assert.deepEqual(await quota(c), [4, 4428, 1]);
  assert.equal((await c.call("GET", "/notifications")).data[0].title, "Hasil siap");

  const url = base + new URL(gen.assets[0].url).pathname;
  assert.deepEqual(Buffer.from(await (await realFetch(url)).arrayBuffer()), JPG);
  const file = `/generations/${id}/assets/${gen.assets[0].id}/download`;
  assert.deepEqual((await c.call("GET", file)).raw, JPG);
  assert.equal((await other.call("GET", file)).status, 404);
  assert.equal((await other.call("GET", `/generations/${id}`)).status, 404);
  assert.equal((await other.call("DELETE", `/generations/${id}`)).status, 404);
  assert.equal((await other.call("GET", "/generations")).meta.total, 0);
  assert.equal((await c.call("GET", "/generations?service=banner&status=succeeded&sort=-created_at")).meta.total, 1);
  assert.equal((await c.call("GET", "/generations?service=carousel")).meta.total, 0);

  const again = (await c.call("POST", `/generations/${id}/regenerate`)).data;
  assert.notEqual(again.id, id);
  assert.equal((await finished(c, again.id)).status, "succeeded");
  assert.equal((await c.call("POST", "/generations", wants())).error.code, "DAILY_LIMIT_REACHED");
  assert.equal((await c.call("POST", `/generations/${id}/cancel`)).error.code, "CONFLICT");
  assert.equal((await c.call("DELETE", `/generations/${id}`)).status, 200);
  assert.equal((await realFetch(url)).status, 404);
  assert.equal((await c.call("GET", `/generations/${id}`)).status, 404);
});

test("generate: izin plan dan isian diperiksa sebelum kuota dipotong", async () => {
  const c = await newUser();
  const fail = async (body) => (await c.call("POST", "/generations", body)).error.code;
  assert.equal(await fail(wants(1, {}, { service: "menufb" })), "PLAN_REQUIRED");
  assert.equal(await fail(wants(1, { quality: "high" })), "PLAN_REQUIRED");
  assert.equal(await fail(wants(1, { aspect_ratio: "16:9" })), "PLAN_REQUIRED");
  assert.equal(await fail(wants(2)), "VALIDATION_ERROR");
  assert.equal(await fail(wants(1, { n: 0 })), "VALIDATION_ERROR");
  assert.equal(await fail(wants(1, {}, { prompts: [] })), "VALIDATION_ERROR");
  assert.equal(await fail(wants(1, {}, { service: "copywriting" })), "VALIDATION_ERROR");
  assert.equal(await fail(wants(1, {}, { type: "image_edit" })), "VALIDATION_ERROR");
  assert.deepEqual(await quota(c), [5, 5000, 2]);
});

test("generate: kuota kembali saat gagal, ditolak, sebagian gagal, dan terputus", async () => {
  const c = await newUser();
  const make = async (body) => finished(c, (await c.call("POST", "/generations", body)).data.id);
  const error = (status, message) => () => Response.json({ errors: [{ code: 1, message }] }, { status });

  makeImage = error(500, "internal");
  const failed = await make(wants());
  assert.deepEqual([failed.status, failed.error.message], ["failed", "Hasil gagal dibuat. Coba lagi. Kuotamu sudah dikembalikan."]);
  makeImage = error(400, "Input prompt contains NSFW content");
  assert.equal((await make(wants())).status, "rejected");
  // Hasil yang tertahan filter diulang sekali, prompt yang ditolak tidak.
  let tries = 0;
  const flagged = error(400, "AiError: Your output has been flagged. Please choose another prompt");
  makeImage = () => (tries++, flagged());
  assert.deepEqual([(await make(wants())).status, tries], ["rejected", 2]);
  makeImage = () => (tries++, error(400, "Input prompt contains NSFW content")());
  assert.deepEqual([(await make(wants())).status, tries], ["rejected", 3]);
  makeImage = error(429, "you have used up your daily free allocation of 10,000 neurons");
  assert.match((await make(wants())).error.message, /Jatah generate hari ini/);
  makeImage = () => Response.json({ result: { image: Buffer.from("<html>").toString("base64") } });
  assert.equal((await make(wants())).status, "failed");
  assert.deepEqual(await quota(c), [5, 5000, 2]);

  await buy(c, "starter", 99000);
  const before = await quota(c);
  let calls = 0;
  makeImage = () => (calls++ ? error(500, "internal")() : imageOk());
  const partial = await make(wants(2));
  assert.deepEqual([partial.status, partial.assets.length], ["succeeded", 1]);
  const after = await quota(c);
  assert.deepEqual([before[0] - after[0], before[1] - after[1], before[2] - after[2]], [1, partial.total_tokens, 1]);

  // Server berhenti di tengah proses: ditutup saat dibuka lagi, dan hasil yang terlambat dibuang.
  let release;
  makeImage = () => new Promise((ok) => (release = () => ok(imageOk())));
  const { id } = (await c.call("POST", "/generations", wants())).data;
  while (!release) await new Promise((ok) => setTimeout(ok, 10));
  assert.equal((await c.call("DELETE", `/generations/${id}`)).error.code, "CONFLICT");
  await prisma.generation.update({ where: { id }, data: { createdAt: new Date(Date.now() - 6 * 60_000) } });
  await prisma.subscription.update({ where: { userId: c.id }, data: { startedAt: new Date(Date.now() - DAY) } });
  await Promise.all([c.call("GET", "/generations"), c.call("GET", "/generations")]);
  assert.equal((await c.call("GET", `/generations/${id}`)).data.status, "failed");
  assert.deepEqual(await quota(c), after);
  const files = () => readdirSync(path.join(process.env.UPLOAD_DIR, "generations")).length;
  const count = files();
  release();
  await new Promise((ok) => setTimeout(ok, 300));
  assert.equal(files(), count);
  assert.deepEqual(await quota(c), after);
  makeImage = imageOk;
});

test("edit foto: foto terunggah dipakai sebagai acuan, prompt disusun dari isian", async () => {
  const [c, other] = [await newUser(), await newUser()];
  assert.equal((await client().upload("/uploads", JPG)).status, 401);
  assert.equal((await c.upload("/uploads", Buffer.from("<script>"))).status, 400);
  assert.equal((await c.upload("/uploads", Buffer.concat([JPG, Buffer.alloc(10 * 1024 * 1024)]))).error.code, "PAYLOAD_TOO_LARGE");
  const up = await c.upload("/uploads", JPG);
  assert.equal(up.status, 201);
  const [file] = readdirSync(path.join(process.env.UPLOAD_DIR, "products"));
  assert.equal((await realFetch(`${base}/uploads/products/${file}`)).status, 404);

  // Try-on tidak termasuk plan Free.
  const body = wants(1, {}, { service: "tryonaffiliate", type: "image_edit", input: { product_name: "Kemeja Lino" }, prompts: [], upload_ids: [up.data.upload_id] });
  assert.equal((await c.call("POST", "/generations", body)).error.code, "PLAN_REQUIRED");
  await buy(c, "pro", 249000);
  await buy(other, "pro", 249000);
  assert.equal((await other.call("POST", "/generations", body)).error.message, "Unggah foto produk lebih dulu.");
  assert.equal((await c.call("POST", "/generations", { ...body, upload_ids: [] })).error.code, "VALIDATION_ERROR");

  const sent = [];
  makeImage = (form) => (sent.push(form), imageOk());
  const first = (await c.call("POST", "/generations", body)).data;
  assert.equal((await finished(c, first.id)).status, "succeeded");
  const again = (await c.call("POST", `/generations/${first.id}/regenerate`)).data;
  assert.equal((await finished(c, again.id)).status, "succeeded");
  for (const form of sent) {
    assert.match(form.get("prompt"), /Kemeja Lino/);
    assert.deepEqual(Buffer.from(await form.get("input_image_0").arrayBuffer()), JPG);
  }
  assert.equal(sent.length, 2);

  // Logo mode mockup dan isian yang bentuknya salah.
  const logo = { ...body, service: "logoaffiliate", input: { brand_name: "Senja", output_mode: "mockup" } };
  assert.match((await finished(c, (await c.call("POST", "/generations", logo)).data.id)).prompt, /Senja/);
  const broken = await c.call("POST", "/generations", { ...body, service: "reviewaffiliate", input: { headline_text: 5 } });
  assert.deepEqual([broken.status, broken.error.message], [400, "Isian form tidak valid. Muat ulang halaman lalu coba lagi."]);
  makeImage = imageOk;
});

test("generate teks: hasil bisa dibaca dan diunduh, tanpa memotong kuota gambar", async () => {
  const c = await newUser();
  await buy(c, "starter", 99000);
  const before = await quota(c);
  let sent;
  makeText = (body) => ((sent = body), Response.json({ choices: [{ message: { content: "Ngopi dulu, kak" } }], usage: { total_tokens: 900 } }));
  const body = { service: "copywriting", type: "text", input: { summary: "Kopi Senja" }, prompts: [], upload_ids: [], options: {} };
  const { id } = (await c.call("POST", "/generations", body)).data;
  const gen = await finished(c, id);
  assert.deepEqual([gen.status, gen.total_tokens, gen.size], ["succeeded", 900, null]);
  assert.deepEqual([gen.assets[0].kind, gen.assets[0].text_content], ["text", "Ngopi dulu, kak"]);
  assert.match(sent.messages[1].content, /Kopi Senja/);
  const after = await quota(c);
  assert.deepEqual([before[0] - after[0], before[1] - after[1], before[2] - after[2]], [0, 900, 0]);
  const file = await c.call("GET", `/generations/${id}/assets/${gen.assets[0].id}/download`);
  assert.match(file.headers.get("content-type"), /text\/plain/);
  assert.equal(file.raw.toString(), "Ngopi dulu, kak");

  makeText = () => Response.json({ choices: [{ message: { content: "" } }] });
  const empty = await finished(c, (await c.call("POST", "/generations", body)).data.id);
  assert.equal(empty.status, "failed");
  assert.deepEqual(await quota(c), after);
  assert.equal((await c.call("DELETE", `/generations/${id}`)).status, 200);
});

test("admin: plan, order plan, langganan, kuota, dan pemakaian", async () => {
  const [admin, c] = [await newUser(), await newUser()];
  const api = async (method, url, body, who = admin) => {
    const res = await realFetch(`${base}/api/admin${url}`, {
      method, headers: { Authorization: `Bearer ${who.token}`, "Content-Type": "application/json" }, body: body && JSON.stringify(body),
    });
    return { status: res.status, ...(await res.json()) };
  };
  for (const [method, url] of [["GET", "/plans"], ["GET", "/plan-orders"], ["GET", "/generations"], ["GET", `/users/${c.id}`], ["POST", `/users/${c.id}/quota`]]) {
    assert.equal((await api(method, url)).status, 403, url);
  }
  await prisma.user.update({ where: { id: admin.id }, data: { role: "admin" } });

  // Plan
  const plans = (await api("GET", "/plans")).data;
  const free = plans.find((p) => p.slug === "free");
  assert.equal((await api("PATCH", `/plans/${free.id}`, { price: 5000 })).status, 400);
  assert.equal((await api("PATCH", `/plans/${free.id}`, { is_active: false })).status, 400);
  assert.equal((await api("PATCH", `/plans/${free.id}`, {})).status, 400);
  assert.equal((await api("PATCH", "/plans/999999", { price: 5000 })).status, 404);
  const { id: _id, is_active: _active, subscribers: _n, ...copy } = plans.find((p) => p.slug === "pro");
  await prisma.plan.deleteMany({ where: { slug: "tes" } });
  assert.equal((await api("POST", "/plans", { ...copy, slug: "pro" })).status, 409);
  assert.equal((await api("POST", "/plans", { ...copy, slug: "tes", services: ["ngawur"] })).status, 400);
  const made = await api("POST", "/plans", { ...copy, slug: "tes", name: "Tes", price: 50000, strike_price: null });
  assert.deepEqual([made.status, made.slug, made.subscribers], [201, "tes", 0]);
  assert.equal((await api("PATCH", `/plans/${made.id}`, { strike_price: 40000 })).status, 400);
  assert.equal((await api("PATCH", `/plans/${made.id}`, { is_active: false })).is_active, false);
  assert.equal((await c.call("POST", "/billing/checkout", { plan_slug: "tes" })).status, 404);
  assert.ok(!(await c.call("GET", "/public/plans")).data.some((p) => p.slug === "tes"));
  await prisma.plan.delete({ where: { id: made.id } });

  // Order plan ditandai lunas sekali, dan tagihan Midtrans-nya ditutup.
  const code = (await c.call("POST", "/billing/checkout", { plan_slug: "starter" })).data.order_number;
  const statsBefore = await api("GET", "/stats");
  const both = await Promise.all([api("POST", `/plan-orders/${code}/mark-paid`), api("POST", `/plan-orders/${code}/mark-paid`)]);
  assert.ok(both.some((x) => x.status === 200));
  assert.equal((await api("POST", `/plan-orders/${code}/mark-paid`)).status, 409);
  assert.ok(cancelled.includes(code));
  assert.equal((await api("POST", "/plan-orders/DNM-20260101-AAAAAAAA/mark-paid")).status, 404);
  assert.equal(await prisma.usageLedger.count({ where: { userId: c.id, type: "plan_grant", note: "Plan Starter" } }), 1);
  const orders = await api("GET", `/plan-orders?status=paid&q=${c.email}`);
  assert.equal(orders.meta.total, 1);
  assert.deepEqual([orders.data[0].order_number, orders.data[0].payment_type, orders.data[0].user.email], [code, "manual", c.email]);
  assert.match(orders.data[0].invoice_number, /^INV\//);
  const stats = await api("GET", "/stats");
  assert.deepEqual([stats.plan_paid_orders - statsBefore.plan_paid_orders, stats.plan_revenue - statsBefore.plan_revenue], [1, 99000]);

  // Kuota dan plan user
  const rest = (await api("GET", `/users/${c.id}`)).quota;
  const more = await api("POST", `/users/${c.id}/quota`, { images: 10, note: "Bonus" });
  assert.deepEqual([more.quota.images_left, more.quota.tokens_left], [rest.images_left + 10, rest.tokens_left]);
  assert.equal((await api("POST", `/users/${c.id}/quota`, { images: -99999, note: "Salah" })).status, 400);
  assert.equal((await api("POST", `/users/${c.id}/quota`, { note: "Kosong" })).status, 400);
  const usage = await api("GET", `/users/${c.id}/usage`);
  assert.deepEqual([usage.data[0].type, usage.data[0].images, usage.data[0].note], ["admin_adjust", 10, "Bonus"]);
  assert.equal((await api("POST", `/users/${c.id}/plan`, { plan_slug: "tidakada" })).status, 404);
  assert.equal((await api("POST", `/users/${c.id}/plan`, { plan_slug: "pro" })).subscription.plan.slug, "pro");
  const back = await api("POST", `/users/${c.id}/plan`, { plan_slug: "free" });
  assert.deepEqual([back.subscription.plan.slug, back.quota.images_left], ["free", 5]);
  assert.equal((await api("POST", `/users/${c.id}/plan`, { plan_slug: "free" })).status, 400);
  assert.equal((await api("GET", "/users/999999")).status, 404);

  // Pemakaian AI, tanpa membuka prompt user
  await finished(c, (await c.call("POST", "/generations", wants())).data.id);
  const gens = await api("GET", `/generations?user_id=${c.id}`);
  assert.deepEqual([gens.meta.total, gens.data[0].status, gens.data[0].results], [1, "succeeded", 1]);
  assert.ok(!JSON.stringify(gens).includes("poster kopi"));
  assert.equal((await api("GET", "/commissions")).meta.total, await prisma.affiliateCommission.count());
});

const adminApi = (admin) => async (method, url, body) => {
  const res = await realFetch(`${base}/api/admin${url}`, {
    method, headers: { Authorization: `Bearer ${admin.token}`, "Content-Type": "application/json" }, body: body && JSON.stringify(body),
  });
  return { status: res.status, ...(await res.json()) };
};
async function newAdmin() {
  const admin = await newUser();
  await prisma.user.update({ where: { id: admin.id }, data: { role: "admin" } });
  return adminApi(admin);
}
const statusOf = async (id) => (await prisma.user.findUnique({ where: { id } })).status;

test("status akun: mengikuti verifikasi email dan blokir, bukan pembayaran", async () => {
  const api = await newAdmin();
  const register = async (email) => {
    await client().call("POST", "/auth/register", { name: "Status", email, password: "Rahasia123" });
    return (await prisma.user.findUnique({ where: { email } })).id;
  };

  const c = client();
  const id = await register("status@v1.test");
  assert.equal(await statusOf(id), "inactive");
  assert.equal((await c.login("status@v1.test")).error.code, "EMAIL_NOT_VERIFIED");
  await c.call("POST", "/auth/verify-email", { email: "status@v1.test", otp: otpFor("status@v1.test") });
  assert.equal(await statusOf(id), "active");
  assert.equal((await c.login("status@v1.test")).data.user.status, "active");

  // Bayar dan refund tidak mengubah status akun.
  const order = await buy(c, "starter", 99000);
  assert.equal(await statusOf(id), "active");
  await webhook(paidStatus(order, 99000, "refund"));
  assert.equal(await statusOf(id), "active");

  // Blokir: keluar dari semua perangkat, dan pembayaran tidak membukanya.
  const pending = (await c.call("POST", "/billing/checkout", { plan_slug: "starter" })).data.order_number;
  assert.equal((await api("PATCH", `/users/${id}`, { status: "suspended" })).user.status, "suspended");
  assert.equal((await c.call("GET", "/auth/me")).status, 401);
  assert.equal((await c.login("status@v1.test")).status, 403);
  await webhook(paidStatus(pending, 99000));
  assert.equal(await statusOf(id), "suspended");
  assert.equal((await api("PATCH", `/users/${id}`, { status: "active" })).user.status, "active");
  assert.equal((await c.login("status@v1.test")).status, 200);
  assert.equal((await api("PATCH", `/users/${id}`, { status: "inactive" })).status, 400);

  // Diblokir sebelum verifikasi: kode OTP tidak membuka blokirnya.
  const blocked = await register("blokir@v1.test");
  await api("PATCH", `/users/${blocked}`, { status: "suspended" });
  await client().call("POST", "/auth/verify-email", { email: "blokir@v1.test", otp: otpFor("blokir@v1.test") });
  assert.equal(await statusOf(blocked), "suspended");

  // Diaktifkan admin = email dianggap terverifikasi. Buka blokir akun yang belum verifikasi = kembali inactive.
  const manual = await register("manual@v1.test");
  await api("PATCH", `/users/${manual}`, { status: "suspended" });
  assert.equal((await api("PATCH", `/users/${manual}`, { status: "inactive" })).user.status, "inactive");
  assert.equal((await client().login("manual@v1.test")).error.code, "EMAIL_NOT_VERIFIED");
  assert.ok((await api("PATCH", `/users/${manual}`, { status: "active" })).user.email_verified_at);
  assert.equal((await client().login("manual@v1.test")).status, 200);

  // Reset password lewat email juga membuktikan emailnya.
  const reset = await register("reset@v1.test");
  await client().call("POST", "/auth/forgot-password", { email: "reset@v1.test" });
  await new Promise((r) => setTimeout(r, 50));
  const token = mails.filter((m) => m.includes("ke=reset@v1.test | Reset")).at(-1).match(/token=([a-f0-9]{64})/)[1];
  await client().call("POST", "/auth/reset-password", { token, password: "Reset12345" });
  assert.equal(await statusOf(reset), "active");
});

const voucher = (data) => prisma.voucher.create({ data: { type: "percent", value: 10, ...data } });
const usedOf = async (code) => (await prisma.voucher.findUnique({ where: { code } })).used;
const checkout = (c, plan_slug, voucher_code) => c.call("POST", "/billing/checkout", { plan_slug, voucher_code });

test("voucher plan: harga terpotong, order dilanjutkan, sekali per akun", async () => {
  const c = await newUser();
  const api = await newAdmin();
  await voucher({ code: "HEMAT10" });
  const check = (plan_slug, voucher_code) => c.call("POST", "/billing/vouchers/check", { plan_slug, voucher_code });
  assert.deepEqual((await check("starter", "hemat10")).data, { voucher_code: "HEMAT10", subtotal: 99000, discount: 9900, total: 89100 });
  assert.equal((await check("starter", "NGAWUR")).error.message, "Kode voucher tidak valid atau sudah habis.");
  assert.equal((await check("free", "HEMAT10")).status, 404);
  assert.equal((await client().call("POST", "/billing/vouchers/check", { plan_slug: "starter", voucher_code: "HEMAT10" })).status, 401);
  assert.equal(await prisma.planOrder.count({ where: { userId: c.id } }), 0);

  const first = (await checkout(c, "starter", "hemat10")).data;
  assert.equal(first.status, "pending");
  assert.equal((await checkout(c, "starter", "HEMAT10")).data.order_number, first.order_number);
  assert.notEqual((await checkout(c, "starter")).data.order_number, first.order_number); // tanpa voucher = harga lain
  assert.match((await checkout(c, "pro", "HEMAT10")).error.message, new RegExp(first.order_number));
  assert.equal(await usedOf("HEMAT10"), 0);

  // Harga penuh ditolak; yang benar harga setelah voucher.
  await webhook(paidStatus(first.order_number, 99000));
  assert.equal((await c.call("GET", "/billing/subscription")).data.plan.slug, "free");
  const paid = paidStatus(first.order_number, 89100);
  await Promise.all([webhook(paid), webhook(paid)]);
  assert.equal(await usedOf("HEMAT10"), 1);
  const order = (await c.call("GET", `/billing/orders/${first.order_number}`)).data;
  assert.deepEqual([order.status, order.subtotal, order.discount, order.total, order.voucher_code], ["paid", 99000, 9900, 89100, "HEMAT10"]);
  const inv = (await c.call("GET", "/billing/invoices")).data[0];
  assert.deepEqual([inv.items[0].price, inv.subtotal, inv.discount, inv.total, inv.voucher_code], [99000, 99000, 9900, 89100, "HEMAT10"]);
  assert.equal((await c.call("GET", `/billing/invoices/${inv.id}/pdf`)).raw.toString("latin1").match(/\/Type \/Page\b/g).length, 1);
  assert.equal((await checkout(c, "starter", "HEMAT10")).error.message, "Voucher ini sudah pernah kamu pakai.");
  const seen = (await api("GET", `/plan-orders?q=${first.order_number}`)).data[0];
  assert.deepEqual([seen.subtotal, seen.discount, seen.total, seen.voucher_code], [99000, 9900, 89100, "HEMAT10"]);
});

test("voucher plan: 100%, minimal bayar, belum mulai, berakhir, dan nonaktif", async () => {
  const c = await newUser();
  await voucher({ code: "GRATIS", value: 100 });
  await voucher({ code: "SISA500", type: "fixed", value: 98500 });
  await voucher({ code: "BESAR", type: "fixed", value: 999999 });
  const free = (await checkout(c, "starter", "GRATIS")).data;
  assert.deepEqual([free.status, free.snap_token, free.redirect_url], ["paid", null, null]);
  assert.equal((await c.call("GET", "/billing/subscription")).data.plan.slug, "starter");
  assert.equal((await c.call("GET", `/billing/orders/${free.order_number}`)).data.payment_type, "voucher");
  assert.equal((await c.call("GET", "/billing/invoices")).data[0].total, 0);
  assert.equal(await usedOf("GRATIS"), 1);
  assert.equal((await checkout(c, "starter", "GRATIS")).status, 400);
  assert.match((await checkout(c, "starter", "SISA500")).error.message, /minimal Rp1\.000/);
  assert.equal((await c.call("POST", "/billing/vouchers/check", { plan_slug: "pro", voucher_code: "BESAR" })).data.total, 0);

  await voucher({ code: "NANTI", startsAt: new Date(Date.now() + DAY) });
  await voucher({ code: "LEWAT", endsAt: new Date(Date.now() - DAY) });
  await voucher({ code: "MATI", isActive: false });
  for (const code of ["NANTI", "LEWAT", "MATI"]) assert.equal((await checkout(c, "pro", code)).status, 400, code);
});

test("voucher plan: kuota tidak terlewati walau checkout bersamaan, dan kembali saat dibatalkan", async () => {
  const users = await Promise.all(Array.from({ length: 5 }, newUser));
  await voucher({ code: "DUA", quota: 2 });
  const all = await Promise.all(users.map((c) => checkout(c, "starter", "DUA")));
  assert.deepEqual(all.map((r) => r.status).sort(), [201, 201, 400, 400, 400]);
  const [a, b] = users.filter((_, i) => all[i].status === 201);
  const late = users.find((_, i) => all[i].status === 400);
  const { order_number } = (await checkout(a, "starter", "DUA")).data; // order sendiri tetap bisa dilanjutkan
  await a.call("POST", `/billing/orders/${order_number}/cancel`);
  const next = (await checkout(late, "starter", "DUA")).data.order_number;
  await webhook(paidStatus(next, 89100));
  await webhook(paidStatus((await checkout(b, "starter", "DUA")).data.order_number, 89100));
  assert.equal(await usedOf("DUA"), 2);
  assert.equal((await checkout(a, "starter", "DUA")).status, 400);

  // Order yang tagihannya sudah lewat 24 jam tidak menahan kuota.
  await voucher({ code: "SATU", quota: 1 });
  const old = (await checkout(a, "starter", "SATU")).data.order_number;
  assert.equal((await checkout(b, "starter", "SATU")).status, 400);
  await prisma.planOrder.update({ where: { orderCode: old }, data: { createdAt: new Date(Date.now() - DAY - 1000) } });
  assert.equal((await checkout(b, "starter", "SATU")).status, 201);
});

// Affiliate + user yang mendaftar lewat kodenya.
let affSeq = 0;
async function referral() {
  const owner = await newUser();
  const aff = await prisma.affiliate.create({ data: { userId: owner.id, code: `AFF${++affSeq}`, commissionAmount: 63000 } });
  const c = await newUser({ ref: aff.code.toLowerCase() });
  const commissions = () => prisma.affiliateCommission.findMany({ where: { affiliateId: aff.id }, include: { planOrder: true }, orderBy: { id: "asc" } });
  return { owner, aff, c, commissions };
}

test("komisi plan: kode referral saat daftar, hanya pembelian pertama, sekali walau webhook berulang", async () => {
  const { aff, c, commissions } = await referral();
  assert.equal((await prisma.user.findUnique({ where: { id: c.id } })).referredById, aff.id);
  const bad = await client().call("POST", "/auth/register", { name: "Salah", email: "salah@v1.test", password: "Rahasia123", ref: "NGAWUR" });
  assert.deepEqual([bad.status, bad.error.message, bad.error.details[0].field], [400, "Kode referral tidak ditemukan.", "ref"]);
  assert.equal(await prisma.user.findUnique({ where: { email: "salah@v1.test" } }), null);
  const none = await newUser({ ref: "" });
  assert.equal((await prisma.user.findUnique({ where: { id: none.id } })).referredById, null);

  const order = (await checkout(c, "starter")).data.order_number;
  assert.equal((await commissions()).length, 0); // belum lunas
  await Promise.all([webhook(paidStatus(order, 99000)), webhook(paidStatus(order, 99000))]);
  await webhook(paidStatus(order, 99000));
  let rows = await commissions();
  assert.deepEqual(rows.map((r) => [r.planOrder.orderCode, r.amount, r.status, r.orderId]), [[order, 63000, "pending", null]]);

  await buy(c, "pro", 249000);
  assert.equal((await commissions()).length, 1);
  await buy(none, "starter", 99000);
  assert.equal((await commissions()).length, 1);
});

test("komisi plan: batal saat refund, juga yang sudah disetujui, dan tidak muncul lagi", async () => {
  const { c, commissions } = await referral();
  const order = await buy(c, "starter", 99000);
  await prisma.affiliateCommission.updateMany({ where: { planOrder: { orderCode: order } }, data: { status: "approved" } });
  await webhook(paidStatus(order, 99000, "refund"));
  assert.deepEqual((await commissions()).map((r) => r.status), ["cancelled"]);
  await webhook(paidStatus(order, 99000)); // notifikasi lunas yang terlambat
  await buy(c, "pro", 249000); // bukan pembelian pertama lagi
  assert.deepEqual((await commissions()).map((r) => r.status), ["cancelled"]);

  // Refund pembelian kedua tidak membatalkan komisi pembelian pertama.
  const two = await referral();
  await buy(two.c, "starter", 99000);
  await webhook(paidStatus(await buy(two.c, "pro", 249000), 249000, "refund"));
  assert.deepEqual((await two.commissions()).map((r) => r.status), ["pending"]);
});

test("komisi plan: tidak untuk kode sendiri, order Rp0, atau pembeli paket lama", async () => {
  const { owner, aff, commissions } = await referral();
  await prisma.user.update({ where: { id: owner.id }, data: { referredById: aff.id } });
  await buy(owner, "starter", 99000);
  assert.equal((await commissions()).length, 0);

  // Order Rp0 tidak dapat komisi dan tidak menghabiskan jatah pembelian pertama.
  const free = await referral();
  await voucher({ code: "AFFGRATIS", value: 100 });
  assert.equal((await checkout(free.c, "starter", "AFFGRATIS")).data.status, "paid");
  assert.equal((await free.commissions()).length, 0);
  await buy(free.c, "pro", 249000);
  assert.equal((await free.commissions()).length, 1);

  const old = await referral();
  const product = await prisma.product.upsert({ where: { code: "tes" }, update: {}, create: { code: "tes", name: "Paket lama", price: 5000 } });
  await prisma.order.create({ data: { orderCode: "DNM-20260101-AAAAAAAA", userId: old.c.id, productId: product.id, subtotal: 5000, total: 5000, status: "paid", paidAt: new Date() } });
  await buy(old.c, "starter", 99000);
  assert.equal((await old.commissions()).length, 0);
});

test("admin: komisi mengirim nomor order plan dan nama plan; lunas manual juga dapat komisi", async () => {
  const api = await newAdmin();
  const { aff, c } = await referral();
  const order = (await checkout(c, "pro")).data.order_number;
  assert.equal((await api("POST", `/plan-orders/${order}/mark-paid`)).status, 200);
  const find = async () => (await api("GET", "/commissions?per_page=100")).data.find((r) => r.affiliate.code === aff.code);
  const row = await find();
  assert.deepEqual([row.planOrder, row.order, row.amount], [{ orderCode: order, planName: "Pro" }, null, 63000]);
  await api("PATCH", `/commissions/${row.id}`, { status: "approved" });
  assert.equal((await find()).status, "approved");
});

test("format error seragam dan CORS dengan cookie", async () => {
  const c = client();
  assert.equal((await c.call("GET", "/billing/invoices")).error.code, "UNAUTHENTICATED");
  assert.equal((await c.call("POST", "/auth/login", { email: "salah" })).error.details.length > 0, true);
  const settings = (await c.call("GET", "/public/settings")).data;
  assert.deepEqual([settings.midtrans_client_key, settings.midtrans_mode], ["SB-Mid-client-TESTKEY", "sandbox"]);
  const { config } = await import("../src/config.js");
  const cors = (origin) => realFetch(`${base}/api/v1/public/plans`, { headers: { Origin: origin } }).then((r) => r.headers);
  assert.equal((await cors(config.corsOrigins[0])).get("access-control-allow-credentials"), "true");
  assert.equal((await cors("https://jahat.example")).get("access-control-allow-origin"), null);
});

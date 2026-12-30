// Jawaban sukses dari endpoint yang belum dipanggil di tes lain, dicocokkan dengan dokumentasi Swagger.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || "mysql://root:@localhost:3306/design_naikmarketing_test";
process.env.MIDTRANS_SERVER_KEY = "";
process.env.SMTP_HOST = "";
process.env.NODE_ENV = "test";
execSync("npx prisma migrate deploy", { env: process.env, stdio: "ignore" });

const { createApp } = await import("../src/app.js");
const { prisma } = await import("../src/lib/prisma.js");
const { checkedFetch } = await import("./spec.js");
const { hashPassword } = await import("../src/services/passwords.js");

const PASSWORD = "Rahasia123";
const OLD_ORDER = "DNM-20260102-AAAA0001";
const PLAN_ORDER = "DNM-20260102-AAAA0002";
let server, base, admin, user, affiliate, token, v1;

const clean = async () => {
  const where = { email: { endsWith: "@respons.test" } };
  await prisma.order.deleteMany({ where: { orderCode: OLD_ORDER } });
  await prisma.invoice.deleteMany({ where: { planOrder: { orderCode: PLAN_ORDER } } });
  await prisma.planOrder.deleteMany({ where: { orderCode: PLAN_ORDER } });
  await prisma.user.deleteMany({ where });
  await prisma.product.deleteMany({ where: { code: { startsWith: "respons" } } });
  await prisma.voucher.deleteMany({ where: { code: "RESPONS" } });
};
async function call(method, path, body, auth = token) {
  const res = await checkedFetch(base + path, {
    method,
    headers: { ...(auth ? { Authorization: `Bearer ${auth}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body && JSON.stringify(body),
  });
  assert.ok(res.ok, `${method} ${path}: ${res.status} ${res.ok ? "" : await res.clone().text()}`);
  return res.headers.get("content-type").includes("json") ? res.json() : res;
}

before(async () => {
  await clean();
  const password = await hashPassword(PASSWORD);
  const make = (name, extra) => prisma.user.create({ data: { name, email: `${name}@respons.test`, password, status: "active", emailVerifiedAt: new Date(), ...extra } });
  admin = await make("admin", { role: "admin" });
  affiliate = await prisma.affiliate.create({ data: { userId: (await make("perujuk")).id, code: "RESPONSTES", commissionAmount: 5000 } });
  user = await make("pembeli", { referredById: affiliate.id });
  const product = await prisma.product.create({ data: { code: "respons-lama", name: "Paket tes", price: 50000 } });
  await prisma.order.create({ data: { orderCode: OLD_ORDER, userId: user.id, productId: product.id, affiliateId: affiliate.id, subtotal: 50000, total: 50000 } });
  const plan = await prisma.plan.findUniqueOrThrow({ where: { slug: "starter" } });
  await prisma.planOrder.create({ data: { orderCode: PLAN_ORDER, userId: user.id, planId: plan.id, planName: plan.name, subtotal: plan.price, total: plan.price } });
  await new Promise((ok) => (server = createApp().listen(0, ok)));
  base = `http://localhost:${server.address().port}`;
  token = (await call("POST", "/api/login", { email: admin.email, password: PASSWORD }, null)).access_token;
  v1 = (await call("POST", "/api/v1/auth/login", { email: user.email, password: PASSWORD }, null)).data.access_token;
});
after(async () => {
  await clean();
  server?.close();
  await prisma.$disconnect();
});

test("endpoint publik", async () => {
  for (const path of ["/", "/api/health", "/api/products", "/api/config", "/api/recent-purchases"]) await call("GET", path, undefined, null);
});

test("admin: pengguna, order, dan komisi", async () => {
  await call("GET", "/api/admin/users?q=respons.test");
  await call("GET", `/api/admin/users/${user.id}`);
  await call("PATCH", `/api/admin/users/${user.id}`, { status: "active" });
  await call("POST", `/api/admin/users/${user.id}/plan`, { plan_slug: "pro" });
  await call("POST", `/api/admin/users/${user.id}/quota`, { images: 2, note: "Tes dokumentasi" });
  await call("GET", `/api/admin/users/${user.id}/usage`);
  await call("POST", `/api/admin/orders/${OLD_ORDER}/mark-paid`);
  await call("POST", `/api/admin/plan-orders/${PLAN_ORDER}/mark-paid`);
  assert.equal((await call("GET", `/api/admin/orders?q=${OLD_ORDER}`)).data.length, 1);
  assert.equal((await call("GET", `/api/admin/plan-orders?q=${PLAN_ORDER}`)).data.length, 1);
  assert.ok((await call("GET", "/api/admin/commissions")).data.length);
  const { id } = await prisma.affiliateCommission.findFirstOrThrow({ where: { affiliateId: affiliate.id } });
  await call("PATCH", `/api/admin/commissions/${id}`, { status: "approved" });
});

test("admin: paket, plan, voucher, pengaturan, dan pemakaian AI", async () => {
  const product = await call("POST", "/api/admin/products", { code: "respons-baru", name: "Paket baru", price: 1000 });
  await call("PATCH", `/api/admin/products/${product.id}`, { price: 2000 });
  const voucher = await call("POST", "/api/admin/vouchers", { code: "respons", type: "percent", value: 10 });
  await call("PATCH", `/api/admin/vouchers/${voucher.id}`, { quota: 5, ends_at: new Date(Date.now() + 86_400_000).toISOString() });
  for (const path of ["products", "vouchers", "plans", "settings", "stats"]) await call("GET", `/api/admin/${path}`);
  await prisma.generation.create({
    data: { userId: user.id, service: "banner", type: "image", prompts: ["x"], options: { n: 1, quality: "low", aspect_ratio: "1:1" }, size: "1024x1024", imagesReserved: 1, tokensEstimated: 572 },
  });
  assert.ok((await call("GET", `/api/admin/generations?user_id=${user.id}`)).data.length);
});

test("pengguna: order, invoice, generate, riwayat, dan logout", async () => {
  await call("GET", "/api/orders", undefined, v1);
  await call("GET", "/api/v1/services", undefined, v1);
  assert.equal((await call("GET", "/api/v1/billing/orders", undefined, v1)).data.length, 1);
  const [invoice] = (await call("GET", "/api/v1/billing/invoices", undefined, v1)).data;
  await call("GET", `/api/v1/billing/invoices/${invoice.id}`, undefined, v1);
  await call("GET", `/api/v1/billing/invoices/${invoice.id}/pdf`, undefined, v1);
  const gen = await prisma.generation.create({
    data: { userId: user.id, service: "copywriting", type: "text", prompts: ["x"], options: {}, size: "", imagesReserved: 0, tokensEstimated: 1100, assets: { create: { text: "hasil" } } },
    include: { assets: true },
  });
  await call("GET", `/api/v1/generations/${gen.id}/assets/${gen.assets[0].id}/download`, undefined, v1);
  await call("POST", `/api/v1/generations/${gen.id}/cancel`, undefined, v1);
  await call("DELETE", "/api/histories", undefined, v1);
  await call("POST", "/api/v1/auth/logout-all", undefined, v1);
});

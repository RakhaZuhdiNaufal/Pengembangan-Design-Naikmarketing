import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { ah, notFound } from "../../lib/errors.js";
import { parse, s } from "../../lib/validate.js";
import { limiter } from "../../middleware/rateLimit.js";
import { currentSubscription, publicSubscription } from "../../services/subscriptions.js";
import { cancelPlanOrder, checkoutPlan, publicInvoice, publicPlanOrder, quotePlan, syncPlanOrder } from "../../services/planOrders.js";
import { invoicePdf } from "../../services/invoicePdf.js";
import { getSettings } from "../../services/settings.js";
import { listPage, paging } from "./envelope.js";

const r = Router();
const orderCode = (req) => parse(z.object({ code: s.orderCode }), req.params).code;

r.get("/billing/subscription", ah(async (req, res) => {
  res.json({ data: publicSubscription(await currentSubscription(req.user.id)) });
}));

// Harga setelah voucher, sebelum order dibuat. Dibatasi supaya kode tidak bisa ditebak-tebak.
r.post("/billing/vouchers/check", limiter(20, 15), ah(async (req, res) => {
  const b = parse(z.object({ plan_slug: s.code, voucher_code: s.code }), req.body);
  const q = await quotePlan(req.user.id, b.plan_slug, b.voucher_code);
  res.json({ data: { voucher_code: q.voucher.code, subtotal: q.subtotal, discount: q.discount, total: q.total } });
}));

r.post("/billing/checkout", limiter(10), ah(async (req, res) => {
  const b = parse(z.object({ plan_slug: s.code, voucher_code: s.code.nullish() }), req.body);
  const order = await checkoutPlan(req.user, b.plan_slug, b.voucher_code);
  // Voucher 100% langsung lunas: snap_token kosong dan status "paid".
  res.status(201).json({ data: { order_number: order.orderCode, status: order.status, snap_token: order.snapToken, redirect_url: order.snapRedirectUrl } });
}));

r.get("/billing/orders", ah(async (req, res) => {
  const args = { where: { userId: req.user.id }, include: { plan: true } };
  await listPage(res, parse(paging, req.query), prisma.planOrder, args, publicPlanOrder);
}));

r.get("/billing/orders/:code", ah(async (req, res) => {
  res.json({ data: publicPlanOrder(await syncPlanOrder(req.user.id, orderCode(req))) });
}));

r.post("/billing/orders/:code/cancel", ah(async (req, res) => {
  res.json({ data: publicPlanOrder(await cancelPlanOrder(req.user.id, orderCode(req))) });
}));

r.get("/billing/invoices", ah(async (req, res) => {
  const args = { where: { planOrder: { userId: req.user.id } }, include: { planOrder: true }, orderBy: { id: "desc" } };
  await listPage(res, parse(paging, req.query), prisma.invoice, args, publicInvoice);
}));

async function ownInvoice(req) {
  const { id } = parse(z.object({ id: s.id }), req.params);
  const row = await prisma.invoice.findFirst({ where: { id, planOrder: { userId: req.user.id } }, include: { planOrder: true } });
  if (!row) throw notFound("Invoice tidak ditemukan.");
  return publicInvoice(row);
}

r.get("/billing/invoices/:id", ah(async (req, res) => res.json({ data: await ownInvoice(req) })));

r.get("/billing/invoices/:id/pdf", ah(async (req, res) => {
  const inv = await ownInvoice(req);
  const pdf = await invoicePdf(inv, await getSettings());
  res.type("pdf").attachment(`${inv.invoice_number.replaceAll("/", "-")}.pdf`).send(pdf);
}));

export default r;

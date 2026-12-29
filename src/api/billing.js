import { getData, getList, newIdempotencyKey, postData } from "./client.js";

export const getSubscription = () => getData("/billing/subscription");
export const checkVoucher = (planSlug, code) =>
  postData("/billing/vouchers/check", { plan_slug: planSlug, voucher_code: code });
export const checkout = (planSlug, voucherCode) =>
  postData(
    "/billing/checkout",
    { plan_slug: planSlug, voucher_code: voucherCode },
    { headers: { "Idempotency-Key": newIdempotencyKey() } },
  );
export const getOrders = (params) => getList("/billing/orders", params);
export const getOrder = (orderNumber) =>
  getData(`/billing/orders/${encodeURIComponent(orderNumber)}`);
export const cancelOrder = (orderNumber) =>
  postData(`/billing/orders/${encodeURIComponent(orderNumber)}/cancel`);
export const getInvoices = (params) => getList("/billing/invoices", params);
export const getInvoice = (id) => getData(`/billing/invoices/${id}`);

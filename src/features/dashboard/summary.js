// Ringkasan dashboard yang dihitung dari daftar user, order, dan generate, karena backend
// belum punya endpoint untuk angka per periode.
import { adminApi } from "@/api/admin";

const PER_PAGE = 100;
const MAX_PAGES = 20;
export const CHART_DAYS = 30;

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

// Ambil halaman demi halaman sampai habis atau `until(baris terakhir)` terpenuhi.
// `complete: false` berarti data dipotong di MAX_PAGES, jadi angkanya batas bawah.
async function fetchPages(fetchPage, until) {
  const rows = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { data, meta } = await fetchPage(page);
    rows.push(...data);
    if (!data.length || rows.length >= meta.total || until?.(data.at(-1))) return { rows, complete: true };
  }
  return { rows, complete: false };
}

export function countNewUsers(rows, now = new Date()) {
  const since = (days) => rows.filter((u) => new Date(u.created_at) >= addDays(now, 1 - days)).length;
  return { last7: since(7), last30: since(30) };
}

export function summarizeRevenue(rows, now = new Date()) {
  const today = startOfDay(now);
  const days = Array.from({ length: CHART_DAYS }, (_, i) => ({ date: addDays(today, i - CHART_DAYS + 1), total: 0, count: 0 }));
  const byDay = new Map(days.map((d) => [dayKey(d.date), d]));
  let month = 0;
  for (const o of rows) {
    if (!o.paid_at) continue;
    const paid = new Date(o.paid_at);
    if (paid.getFullYear() === now.getFullYear() && paid.getMonth() === now.getMonth()) month += o.total;
    const day = byDay.get(dayKey(paid));
    if (day) {
      day.total += o.total;
      day.count += 1;
    }
  }
  return { month, days };
}

// User diurutkan dari yang terbaru, jadi cukup dibaca sampai lewat 30 hari.
export async function fetchNewUsers() {
  const limit = addDays(new Date(), -29);
  const { rows, complete } = await fetchPages(
    (page) => adminApi.users({ page, per_page: PER_PAGE }),
    (last) => new Date(last.created_at) < limit,
  );
  return { ...countNewUsers(rows), complete };
}

// Order diurutkan dari tanggal dibuat, bukan tanggal lunas, jadi semua order lunas dibaca.
// Pendapatan = order plan (API baru) + order paket (API lama).
export async function fetchRevenue() {
  const [plans, products] = await Promise.all(
    [adminApi.planOrders, adminApi.orders].map((list) => fetchPages((page) => list({ page, per_page: PER_PAGE, status: "paid" }))),
  );
  return { ...summarizeRevenue([...plans.rows, ...products.rows]), complete: plans.complete && products.complete };
}

export async function fetchLatestOrders(count = 5) {
  const params = { page: 1, per_page: count };
  const [plans, products] = await Promise.all([adminApi.planOrders(params), adminApi.orders(params)]);
  return [
    ...plans.data.map((o) => ({ ...o, code: o.order_number, item: `Plan ${o.plan.name}` })),
    ...products.data.map((o) => ({ ...o, code: o.order_code, item: o.product?.name ?? "-" })),
  ]
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, count);
}

export function summarizeGenerations(rows, now = new Date()) {
  const today = startOfDay(now);
  const since = addDays(today, 1 - CHART_DAYS);
  const recent = rows.filter((g) => new Date(g.created_at) >= since);
  const finished = recent.filter((g) => ["succeeded", "failed", "rejected"].includes(g.status));
  const failed = finished.filter((g) => g.status === "failed").length;
  const services = new Map();
  for (const g of recent) services.set(g.service, (services.get(g.service) ?? 0) + 1);
  return {
    today: recent.filter((g) => new Date(g.created_at) >= today).length,
    images: recent.reduce((n, g) => n + (g.type === "text" ? 0 : g.results), 0),
    tokens: recent.reduce((n, g) => n + (g.total_tokens ?? 0), 0),
    failed,
    finished: finished.length,
    services: [...services].sort((a, b) => b[1] - a[1]),
  };
}

// Generate diurutkan dari yang terbaru, jadi cukup dibaca sampai lewat 30 hari.
export async function fetchGenerations() {
  const limit = addDays(new Date(), 1 - CHART_DAYS);
  const { rows, complete } = await fetchPages(
    (page) => adminApi.generations({ page, per_page: PER_PAGE }),
    (last) => new Date(last.created_at) < limit,
  );
  return { ...summarizeGenerations(rows), complete };
}

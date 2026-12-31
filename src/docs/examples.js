// Contoh data karangan. Jangan memakai kunci, token, atau data pengguna asli di sini.
import { SERVICES } from "../services/catalog.js";
import { DEFAULT_SETTINGS } from "../services/settings.js";

const T0 = "2026-12-29T03:15:00.000Z";
const T1 = "2026-12-29T03:20:00.000Z";
const END = "2027-01-28T03:20:00.000Z";
export const TOKEN = "0123456789abcdef".repeat(4);
export const ORDER = "DNM-20261229-9F2C41AB";
const SNAP = "00000000-1111-2222-3333-444444444444";
const SNAP_URL = `https://app.sandbox.midtrans.com/snap/v4/redirection/${SNAP}`;
export const CLIENT_KEY = "SB-Mid-client-CONTOH";

const person = { id: 12, name: "Budi Santoso", email: "budi@example.com" };
const quota = { images_left: 148, tokens_left: 217288, daily_images_left: 23 };
const allServices = SERVICES.map((s) => s.slug);

const plan = {
  id: 3, slug: "pro", name: "Pro", description: "Semua kualitas untuk tim kreatif.", badge: "Paling Populer", price: 249000, strike_price: null,
  billing_period: "monthly", image_quota: 150, token_quota: 220000, daily_image_limit: 25, max_images_per_request: 4, max_output_tokens: 1200,
  allowed_qualities: ["low", "medium", "high"], allowed_sizes: ["1024x1024", "1024x1536", "1536x1024"], gallery_retention_days: 90, services: allServices,
};
const subscription = { id: 8, status: "active", started_at: T1, current_period_end: END, grace_until: null, plan };
const planOrder = {
  id: 21, order_number: ORDER, plan: { slug: "pro", name: "Pro" }, subtotal: 249000, discount: 49800, voucher_code: "HEMAT20", amount: 199200, tax: 0,
  total: 199200, status: "paid", payment_type: "qris", created_at: T0, paid_at: T1, expired_at: "2026-12-30T03:15:00.000Z",
};
const order = {
  order_code: ORDER, status: "pending", product: { code: "regular", name: "Design Naikmarketing - Akses Selamanya" }, subtotal: 99000, discount: 0,
  total: 99000, payment_type: null, snap_token: SNAP, redirect_url: SNAP_URL, paid_at: null, created_at: T0,
};
const { snap_token: _t, redirect_url: _r, ...finished } = order;
const user = {
  ...person, phone: "081234567890", role: "user", status: "active", is_active: true, activated_at: T0, email_verified_at: T0, created_at: T0,
};
const commission = { id: 5, affiliateId: 2, orderId: null, planOrderId: 21, amount: 63000, status: "pending", createdAt: T1 };
const generation = {
  id: 40, service: "banner", type: "image", status: "succeeded", options: { n: 1, quality: "medium", aspect_ratio: "1:1" }, size: "1024x1024",
  prompt: "Poster promo kopi susu gaya minimalis", images_reserved: 1, tokens_estimated: 1356, total_tokens: 1310, error: null,
  assets: [{ id: 55, kind: "image", mime: "image/jpeg", url: "http://localhost:3000/uploads/generations/contoh.jpg" }], created_at: T0, finished_at: T1,
};

export const ex = {
  T0, T1, person, quota, plan, subscription, planOrder, order, user, commission, generation,
  paidOrder: { ...finished, status: "paid", payment_type: "qris", paid_at: T1 },
  checkoutPlan: { order_number: ORDER, status: "pending", snap_token: SNAP, redirect_url: SNAP_URL },
  verification: { email_sent: true, error: null, message: "Email berhasil dikirim.", expires_in: 600, resend_after: 60 },
  account: {
    ...person, role: "user", status: "active", avatar_url: null, email_verified_at: T0, plan: { slug: "pro", current_period_end: END }, quota,
  },
  accessToken: { access_token: TOKEN, expires_in: 900 },
  session: { id: 31, user_agent: "Mozilla/5.0", ip: "203.0.113.10", created_at: T0, last_used_at: T1, is_current: true },
  publicSettings: {
    brand_name: "Design Naikmarketing", tagline: "AI Design Studio", logo_url: "/landing/brand/logo.png", accent_color: null,
    instagram_url: DEFAULT_SETTINGS.instagramUrl, instagram_handle: DEFAULT_SETTINGS.instagramHandle, facebook_url: DEFAULT_SETTINGS.facebookUrl,
    facebook_handle: DEFAULT_SETTINGS.facebookHandle, maintenance_mode: false, midtrans_client_key: CLIENT_KEY, midtrans_mode: "sandbox",
  },
  invoice: {
    id: 12, invoice_number: "INV/2026/12/00012", order_number: ORDER, buyer: { name: person.name, email: person.email },
    items: [{ name: "Plan Pro", quantity: 1, price: 249000 }], subtotal: 249000, discount: 49800, voucher_code: "HEMAT20", tax: 0, total: 199200,
    status: "paid", payment_type: "qris", issued_at: T1, paid_at: T1,
  },
  promptHistory: {
    id: 77, service: "banner", title: "Promo kopi susu", prompt: "Poster promo kopi susu gaya minimalis", form_state: { headline: "Promo Kopi Susu" }, created_at: T0,
  },
  usage: { id: 90, type: "reserve", images: -1, tokens: -1356, note: "Design Feeds", created_at: T0 },
  generationCreated: { id: 40, status: "queued", images_reserved: 1, tokens_estimated: 1356, quota },
  notification: { id: 4, type: "payment", title: "Pembayaran diterima", body: "Plan Pro sudah aktif.", read_at: null, created_at: T1 },
  login: { access_token: TOKEN, token_type: "Bearer", expires_at: END, user },
  product: { code: "regular", name: "Design Naikmarketing - Akses Selamanya", description: "Akses penuh 12 mode, sekali bayar.", price: 99000, strike_price: 700000 },
  history: {
    id: 77, ts: 1798514100000, mode: "banner", label: "Promo kopi susu", primaryColor: "#ef4444", prompt: "Poster promo kopi susu gaya minimalis",
    snapshot: { headline: "Promo Kopi Susu" },
  },
  affiliate: {
    code: "BUDISAA1B2", link: "http://localhost:5174/?ref=BUDISAA1B2", commission_per_sale: 63000, referrals: 3, commissions: { pending: { count: 1, amount: 63000 } },
  },
  settings: DEFAULT_SETTINGS,
  adminProduct: {
    id: 1, code: "regular", name: "Design Naikmarketing - Akses Selamanya", description: "Akses penuh 12 mode, sekali bayar.", price: 99000, strikePrice: 700000,
    isActive: true, createdAt: T0, updatedAt: T0,
  },
  adminVoucher: { id: 6, code: "HEMAT20", type: "percent", value: 20, quota: 100, used: 4, startsAt: null, endsAt: END, isActive: true, createdAt: T0 },
  adminCommission: {
    ...commission,
    affiliate: { id: 2, userId: 9, code: "SITI3F4A", commissionAmount: 63000, balance: 0, createdAt: T0, user: { name: "Siti Aminah", email: "siti@example.com" } },
    order: null, planOrder: { orderCode: ORDER, planName: "Pro" },
  },
  adminPlan: { ...plan, is_active: true, subscribers: 14 },
  adminPlanOrder: { ...planOrder, user: person, invoice_number: "INV/2026/12/00012" },
  adminUser: { user, subscription, quota, generations: 6, paid_plan_orders: 1 },
  supportMessage: { id: 71, sender: "user", body: "Halo admin, pembayaran saya belum masuk.", created_at: T0 },
  adminSupportMessage: { id: 71, sender: "user", body: "Halo admin, pembayaran saya belum masuk.", admin: null, read_at: null, created_at: T0 },
  adminGeneration: {
    id: 40, user: person, service: "banner", type: "image", status: "succeeded", results: 1, images_reserved: 1, total_tokens: 1310, error: null,
    created_at: T0, finished_at: T1,
  },
};

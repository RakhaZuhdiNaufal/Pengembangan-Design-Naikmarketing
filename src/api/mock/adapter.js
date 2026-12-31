// Backend tiruan untuk development (spesifikasi 9.3). Bentuk respons mengikuti
// kontrak 8.3 dan 8.6; tidak ikut ter-bundle kalau VITE_API_MOCK bukan "true".
import { AxiosError } from "axios";
import { PLANS, SERVICES, SETTINGS, SAMPLE_IMAGES, VOUCHERS, seedUsers } from "./fixtures.js";
import { promptsFor } from "../../features/studio/prompts/promptsFor.js";

const DB_KEY = "dnm_mock_db_v1";
const COOKIE_KEY = "dnm_mock_refresh_cookie";
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const TOKENS = { low: 272, medium: 1056, high: 4160 };
const PROMPT_TOKENS = 300;

// outcome: "failed", "rejected", atau "partial" untuk menguji hasil yang tidak berhasil.
export const mockOptions = { latency: 250, queuedMs: 1500, processingMs: 5000, outcome: null };

const uid = (prefix) => `${prefix}_${Math.random().toString(36).slice(2, 12)}`;
const iso = (ms) => new Date(ms).toISOString();

// Bukan pengaman: hanya supaya password yang diketik saat demo tidak tersimpan polos.
const scramble = (text) => {
  let h = 2166136261;
  for (const c of `dnm:${text}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0).toString(36);
};

const emptyDb = () => ({
  users: [], sessions: [], tokens: [], mails: [], periods: [], subscriptions: [],
  ledger: [], orders: [], invoices: [], generations: [], uploads: [], histories: [],
  notifications: [],
});

let db;
const replies = new Map();
export const resetMock = () => {
  db = null;
  replies.clear();
};
const save = () => localStorage.setItem(DB_KEY, JSON.stringify(db));

class Fail extends Error {
  constructor(status, code, message, details) {
    super(message);
    Object.assign(this, { status, code, details });
  }
}

const planOf = (slug) => PLANS.find((p) => p.slug === slug);
const subOf = (user) => db.subscriptions.find((s) => s.user_id === user.id);
const periodOf = (user) => db.periods.find((p) => p.user_id === user.id);

function grantPlan(user, plan) {
  const old = periodOf(user);
  const oldPlan = subOf(user)?.plan_slug;
  // Upgrade di tengah periode: sisa kuota berbayar dibawa (spesifikasi 4.4).
  const carry = old && oldPlan !== "free" && Date.parse(old.period_end) > Date.now();
  const end = iso(Date.now() + (plan.billing_period === "yearly" ? 365 : 30) * DAY);
  db.subscriptions = db.subscriptions.filter((s) => s.user_id !== user.id);
  db.periods = db.periods.filter((p) => p.user_id !== user.id);
  db.subscriptions.push({
    id: uid("sub"), user_id: user.id, plan_slug: plan.slug, status: "active",
    started_at: iso(Date.now()), current_period_end: end, grace_until: null,
  });
  db.periods.push({
    user_id: user.id, period_start: iso(Date.now()), period_end: end,
    image_quota: plan.image_quota + (carry ? old.image_quota - old.images_used : 0),
    token_quota: plan.token_quota + (carry ? old.token_quota - old.tokens_used : 0),
    images_used: 0, tokens_used: 0,
  });
  ledger(user.id, "plan_grant", plan.image_quota, plan.token_quota, `Plan ${plan.name}`);
}

// Siklus langganan: active, lalu grace 3 hari, lalu kembali ke Free (spesifikasi 4.4).
function updateSubscription(user) {
  const sub = subOf(user);
  const end = Date.parse(sub.current_period_end);
  if (Date.now() < end) return;
  const free = planOf("free");
  if (sub.plan_slug === free.slug) return grantPlan(user, free);
  if (Date.now() < end + 3 * DAY) {
    Object.assign(sub, { status: "grace", grace_until: iso(end + 3 * DAY) });
    return;
  }
  const left = quotaOf(user);
  ledger(user.id, "expire", -left.images_left, -left.tokens_left, "Masa tenggang habis");
  grantPlan(user, free);
}

function ledger(userId, type, images, tokens, note) {
  db.ledger.unshift({
    id: uid("led"), user_id: userId, type, images, tokens, note, created_at: iso(Date.now()),
  });
}

function notify(userId, type, title, body) {
  db.notifications.unshift({
    id: uid("ntf"), user_id: userId, type, title, body, read_at: null, created_at: iso(Date.now()),
  });
}

function mail(user, type, subject, path, ttl) {
  const token = uid("tok");
  db.tokens.push({ token, user_id: user.id, type, expires_at: Date.now() + ttl, used: false });
  db.mails.unshift({ id: uid("mail"), to: user.email, subject, url: `${path}?token=${token}` });
}

function takeToken(token, type) {
  const row = db.tokens.find((t) => t.token === token && t.type === type);
  if (!row || row.used || row.expires_at < Date.now())
    throw new Fail(400, "VALIDATION_ERROR", "Tautan tidak valid atau sudah kedaluwarsa.");
  row.used = true;
  return db.users.find((u) => u.id === row.user_id);
}

function load() {
  if (db) return;
  try {
    db = JSON.parse(localStorage.getItem(DB_KEY));
  } catch {
    db = null;
  }
  if (db) return;
  db = emptyDb();
  for (const { password, plan, ...user } of seedUsers) {
    const row = {
      ...user, id: uid("usr"), role: "user", avatar_url: null,
      password: scramble(password), email_verified_at: iso(Date.now()),
    };
    db.users.push(row);
    grantPlan(row, planOf(plan));
  }
}

const usedToday = (user) =>
  db.generations
    .filter(
      (g) =>
        g.user_id === user.id &&
        new Date(g.created_at).toDateString() === new Date().toDateString(),
    )
    .reduce((sum, g) => sum + g.images_reserved, 0);

function quotaOf(user) {
  const p = periodOf(user);
  const daily = planOf(subOf(user).plan_slug).daily_image_limit;
  return {
    images_left: Math.max(0, p.image_quota - p.images_used),
    tokens_left: Math.max(0, p.token_quota - p.tokens_used),
    daily_images_left: Math.max(0, daily - usedToday(user)),
  };
}

function publicUser(user) {
  const sub = subOf(user);
  return {
    id: user.id, name: user.name, email: user.email, role: user.role,
    avatar_url: user.avatar_url, email_verified_at: user.email_verified_at,
    status: user.email_verified_at ? "active" : "inactive",
    plan: { slug: sub.plan_slug, current_period_end: sub.current_period_end },
    quota: quotaOf(user),
  };
}

function openSession(user) {
  const refresh = uid("rt");
  db.sessions.push({
    id: uid("ses"), user_id: user.id, refresh, user_agent: globalThis.navigator?.userAgent ?? "",
    ip: "127.0.0.1", created_at: iso(Date.now()), last_used_at: iso(Date.now()),
  });
  localStorage.setItem(COOKIE_KEY, refresh);
}

const accessToken = (user) => ({
  access_token: `mock.${user.id}.${Date.now() + 15 * MINUTE}`,
  expires_in: 900,
});

function estimate(type, quality, size, n) {
  if (type === "text") return { images: 0, tokens: 1100 };
  const factor = size === "1024x1024" ? 1 : 1.5;
  return { images: n, tokens: Math.round(n * (TOKENS[quality] ?? 0) * factor + PROMPT_TOKENS) };
}

const sizeOf = (ratio) =>
  ({ "1:1": "1024x1024", "16:9": "1536x1024", "3:2": "1536x1024", "4:3": "1536x1024" })[ratio] ??
  "1024x1536";

function checkQuota(user, need) {
  const left = quotaOf(user);
  const fail = (quota, label, required, remaining) => {
    throw new Fail(402, "QUOTA_EXCEEDED",
      `Kuota ${label} periode ini tidak cukup. Dibutuhkan ${required}, sisa ${remaining}.`,
      { quota, required, remaining });
  };
  if (need.images > left.images_left) fail("images", "gambar", need.images, left.images_left);
  if (need.tokens > left.tokens_left) fail("tokens", "token", need.tokens, left.tokens_left);
  if (need.images > left.daily_images_left)
    throw new Fail(429, "DAILY_LIMIT_REACHED",
      `Batas harian tercapai. Sisa hari ini ${left.daily_images_left} gambar.`);
}

function createGeneration(user, { service, type, input = {}, upload_ids = [], options = {} }) {
  const plan = planOf(subOf(user).plan_slug);
  const row = SERVICES.find((s) => s.slug === service);
  if (!row?.capabilities.includes(type))
    throw new Fail(400, "VALIDATION_ERROR", "Layanan ini tidak mendukung jenis generate tersebut.");
  if (!plan.services.includes(service))
    throw new Fail(403, "PLAN_REQUIRED", `Layanan ${row.name} tidak termasuk plan ${plan.name}.`);
  if (type === "image_edit" && !upload_ids.length)
    throw new Fail(400, "VALIDATION_ERROR", "Unggah foto produk lebih dulu.");

  if (service === "generate" && !(input.prompt?.trim() && input.prompt.length <= 2000))
    throw new Fail(400, "VALIDATION_ERROR", "Deskripsi gambar wajib diisi, maksimal 2.000 karakter.");

  const n = type === "text" ? 0 : Number(options.n);
  const size = sizeOf(options.aspect_ratio);
  if (type !== "text") {
    if (!(n >= 1 && n <= plan.max_images_per_request))
      throw new Fail(400, "VALIDATION_ERROR", "Jumlah gambar melebihi batas plan.");
    if (!plan.allowed_qualities.includes(options.quality) || !plan.allowed_sizes.includes(size))
      throw new Fail(403, "PLAN_REQUIRED", "Kualitas atau ukuran ini tidak termasuk plan kamu.");
  }
  const need = estimate(type, options.quality, size, n);
  checkQuota(user, need);
  const period = periodOf(user);
  period.images_used += need.images;
  period.tokens_used += need.tokens;
  ledger(user.id, "reserve", -need.images, -need.tokens, row.name);

  const gen = {
    id: uid("gen"), user_id: user.id, service, type, status: "queued", input, upload_ids, options,
    size, prompt: service === "generate" ? input.prompt : `Prompt ${row.name} disusun di server dari isian form.`,
    images_reserved: need.images, tokens_estimated: need.tokens, total_tokens: null,
    error: null, assets: [], created_at: iso(Date.now()), finished_at: null,
  };
  db.generations.unshift(gen);
  if (type === "image" && DEMO_SERVER) {
    // Langsung processing: gambar asli berbayar, jadi tidak bisa dibatalkan.
    Object.assign(gen, { status: "processing", ai: "waiting" });
    demoServer("/generate", { prompts: promptsFor(service, input, n), size, quality: options.quality }).then((ai) => {
      // Tanpa API key, layanan lain tetap menampilkan gambar contoh.
      gen.ai = ai?.configured === false && service !== "generate" ? null : (ai ?? { urls: [] });
    });
  }
  return gen;
}

const COPY_SAMPLE =
  "Contoh hasil copywriting (mode demo).\n\nHeadline: Tampil lebih percaya diri, mulai hari ini.\n" +
  "Isi: Satu langkah kecil untuk hasil yang langsung terlihat.\nCTA: Coba sekarang";

function release(gen, images, tokens, note) {
  const period = periodOf({ id: gen.user_id });
  period.images_used -= images;
  period.tokens_used -= tokens;
  gen.images_reserved -= images;
  ledger(gen.user_id, "release", images, tokens, note);
}

function advance(gen) {
  if (!["queued", "processing"].includes(gen.status)) return gen;
  const age = Date.now() - Date.parse(gen.created_at);
  if (gen.ai === "waiting") {
    if (age < 3 * MINUTE) return gen;
    gen.ai = { urls: [] };
  }
  if (!gen.ai) {
    if (age < mockOptions.queuedMs) return gen;
    gen.status = "processing";
    if (age < mockOptions.processingMs) return gen;
  }

  gen.finished_at = iso(Date.now());
  const urls = gen.ai?.urls;
  const outcome = !urls ? mockOptions.outcome : urls.length ? null : gen.ai.rejected ? "rejected" : "failed";
  if (["failed", "rejected"].includes(outcome)) {
    gen.status = outcome;
    if (gen.ai?.message) gen.error = { message: `${gen.ai.message} Kuotamu sudah dikembalikan.` };
    release(gen, gen.images_reserved, gen.tokens_estimated, "Generate tidak berhasil");
    return gen;
  }
  gen.status = "succeeded";
  const missing = urls ? gen.images_reserved - urls.length : Number(outcome === "partial" && gen.images_reserved > 1);
  if (missing) release(gen, missing, 0, "Sebagian gambar gagal");
  gen.total_tokens = gen.ai?.tokens || Math.round(gen.tokens_estimated * 0.95);
  const user = db.users.find((u) => u.id === gen.user_id);
  const saved = gen.tokens_estimated - gen.total_tokens;
  periodOf(user).tokens_used -= saved;
  ledger(user.id, "settle", 0, saved, "Penyesuaian token aktual");
  const pool = SAMPLE_IMAGES[gen.size] ?? SAMPLE_IMAGES["1024x1024"];
  gen.assets =
    gen.type === "text"
      ? [{ id: uid("ast"), kind: "text", text_content: COPY_SAMPLE }]
      : Array.from({ length: gen.images_reserved }, (_, i) => ({
          id: uid("ast"), kind: "image", mime: "image/jpeg",
          url: urls?.[i] ?? pool[(db.generations.length + i) % pool.length],
        }));
  notify(user.id, "generation", "Hasil siap", `Hasil ${gen.service} selesai dibuat.`);
  return gen;
}

const own = (list, user, key, value) => {
  const row = list.find((x) => x[key] === value && x.user_id === user.id);
  if (!row) throw new Fail(404, "NOT_FOUND", "Data tidak ditemukan.");
  return row;
};

function page(list, { page: p = 1, limit = 20 } = {}) {
  const n = Number(limit);
  const at = Number(p);
  return {
    list: list.slice((at - 1) * n, at * n),
    meta: { page: at, limit: n, total: list.length, total_pages: Math.ceil(list.length / n) },
  };
}

const mine = (list, user) => list.filter((x) => x.user_id === user.id);

function minimalPdf(lines) {
  const text = lines.map((l) => `(${l.replace(/[()\\]/g, "")}) Tj 0 -22 Td`).join(" ");
  const stream = `BT /F1 13 Tf 60 760 Td ${text} ET`;
  const objects = [
    "<</Type/Catalog/Pages 2 0 R>>",
    "<</Type/Pages/Kids[3 0 R]/Count 1>>",
    "<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>",
    `<</Length ${stream.length}>>stream\n${stream}\nendstream`,
    "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>",
  ];
  let body = "%PDF-1.4\n";
  const offsets = objects.map((o, i) => {
    const at = body.length;
    body += `${i + 1} 0 obj${o}endobj\n`;
    return at;
  });
  const xref = body.length;
  body += `xref\n0 6\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  body += `trailer<</Size 6/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([body], { type: "application/pdf" });
}

const readAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

const accepted = { ok: true };

// [method, path, handler, publik?]. Handler menerima { user, body, query, id, sub }.
// Bila server bantu lokal jalan, pembayaran memakai Midtrans sandbox dan kode OTP dikirim ke email asli.
const DEMO_SERVER = import.meta.env.VITE_SNAP_DEMO_URL;
async function demoServer(path, body) {
  if (!DEMO_SERVER) return null;
  try {
    const res = await fetch(DEMO_SERVER + path, body && {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

function sendOtp(user) {
  const code = String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0");
  user.otp = { code, attempts: 0, sent_at: Date.now() };
  db.tokens = db.tokens.filter((t) => t.user_id !== user.id || t.type !== "verify_email");
  mail(user, "verify_email", `Kode verifikasi: ${code}`, "/verify-email", 24 * 60 * MINUTE);
  demoServer("/otp", { email: user.email, name: user.name, code });
}

// Harga plan setelah voucher; satu voucher sekali per akun.
function quotePlan(user, slug, voucherCode) {
  const plan = planOf(slug);
  if (!plan || !plan.price) throw new Fail(404, "NOT_FOUND", "Plan tidak ditemukan.");
  if (!voucherCode) return { plan, voucher_code: null, subtotal: plan.price, discount: 0, total: plan.price };
  const voucher = VOUCHERS.find((v) => v.code === voucherCode.trim().toUpperCase());
  if (!voucher) throw new Fail(400, "BAD_REQUEST", "Kode voucher tidak valid atau sudah habis.");
  if (mine(db.orders, user).some((o) => o.voucher_code === voucher.code && o.status === "paid"))
    throw new Fail(400, "BAD_REQUEST", "Voucher ini sudah pernah kamu pakai.");
  const discount = Math.floor((plan.price * voucher.percent) / 100);
  return { plan, voucher_code: voucher.code, subtotal: plan.price, discount, total: plan.price - discount };
}

function settleOrder(user, order, paymentType) {
  if (order.status !== "pending") return order;
  const plan = planOf(order.plan.slug);
  const now = iso(Date.now());
  Object.assign(order, { status: "paid", paid_at: now, payment_type: paymentType });
  grantPlan(user, plan);
  db.invoices.unshift({
    id: uid("inv"), user_id: user.id, order_number: order.order_number,
    invoice_number: `INV/${now.slice(0, 4)}/${now.slice(5, 7)}/${String(db.invoices.length + 1).padStart(5, "0")}`,
    items: [{ name: `Plan ${plan.name}`, quantity: 1, price: order.subtotal ?? order.total }],
    subtotal: order.subtotal ?? order.total, discount: order.discount ?? 0, voucher_code: order.voucher_code, tax: order.tax, total: order.total, status: "paid",
    issued_at: now, paid_at: now,
  });
  notify(user.id, "payment", "Pembayaran diterima", `Plan ${plan.name} sudah aktif.`);
  return order;
}

const ROUTES = [
  ["get", "/public/settings", async () => ({
    ...SETTINGS, midtrans_client_key: (await demoServer("/key"))?.client_key ?? "",
  }), true],
  ["get", "/public/plans", () => PLANS, true],

  ["post", "/auth/register", ({ body }) => {
    const email = body.email.toLowerCase();
    if (db.users.some((u) => u.email === email))
      throw new Fail(409, "CONFLICT", "Email sudah terdaftar. Silakan masuk.");
    if (body.ref && body.ref.toUpperCase() !== "TEMAN")
      throw new Fail(400, "VALIDATION_ERROR", "Kode referral tidak ditemukan.");
    const user = {
      id: uid("usr"), name: body.name, email, role: "user", avatar_url: null,
      password: scramble(body.password), email_verified_at: null,
    };
    db.users.push(user);
    grantPlan(user, planOf("free"));
    sendOtp(user);
    return { id: user.id, email, email_sent: true };
  }, true],
  ["post", "/auth/verify-email", ({ body }) => {
    if (body.token) {
      const owner = takeToken(body.token, "verify_email");
      owner.email_verified_at ??= iso(Date.now());
      delete owner.otp;
      return { email: owner.email };
    }
    const user = db.users.find((u) => u.email === body.email.toLowerCase());
    const otp = user?.otp;
    if (!otp || Date.now() - otp.sent_at > 10 * MINUTE)
      throw new Fail(400, "OTP_EXPIRED", "Kode sudah kedaluwarsa. Minta kode baru.");
    if (otp.attempts >= 5) throw new Fail(429, "OTP_LOCKED", "Terlalu banyak salah kode. Minta kode baru.");
    otp.attempts += 1;
    if (otp.code !== body.otp) throw new Fail(400, "OTP_INVALID", "Kode verifikasi salah.");
    user.email_verified_at = iso(Date.now());
    delete user.otp;
    return { email: user.email };
  }, true],
  ["post", "/auth/resend-verification", ({ body }) => {
    const user = db.users.find((u) => u.email === body.email.toLowerCase());
    if (user && !user.email_verified_at) {
      const wait = Math.ceil(((user.otp?.sent_at ?? 0) + MINUTE - Date.now()) / 1000);
      if (wait > 0) throw new Fail(429, "OTP_COOLDOWN", `Tunggu ${wait} detik sebelum meminta kode baru.`);
      sendOtp(user);
    }
    return accepted;
  }, true],
  ["post", "/auth/login", ({ body }) => {
    const user = db.users.find((u) => u.email === body.email.toLowerCase());
    if (!user || user.password !== scramble(body.password))
      throw new Fail(401, "UNAUTHENTICATED", "Email atau password salah.");
    if (!user.email_verified_at)
      throw new Fail(403, "EMAIL_NOT_VERIFIED", "Email belum diverifikasi. Masukkan kode yang dikirim ke emailmu.");
    openSession(user);
    return { ...accessToken(user), user: publicUser(user) };
  }, true],
  ["post", "/auth/refresh", () => {
    const session = db.sessions.find((s) => s.refresh === localStorage.getItem(COOKIE_KEY));
    if (!session) throw new Fail(401, "UNAUTHENTICATED", "Sesi berakhir. Silakan masuk lagi.");
    session.refresh = uid("rt");
    session.last_used_at = iso(Date.now());
    localStorage.setItem(COOKIE_KEY, session.refresh);
    return accessToken(db.users.find((u) => u.id === session.user_id));
  }, true],
  ["post", "/auth/forgot-password", ({ body }) => {
    const user = db.users.find((u) => u.email === body.email.toLowerCase());
    if (user) mail(user, "reset_password", "Atur ulang password", "/reset-password", 60 * MINUTE);
    return accepted;
  }, true],
  ["post", "/auth/reset-password", ({ body }) => {
    const user = takeToken(body.token, "reset_password");
    user.password = scramble(body.password);
    db.sessions = db.sessions.filter((s) => s.user_id !== user.id);
    return accepted;
  }, true],
  ["post", "/auth/logout", () => {
    db.sessions = db.sessions.filter((s) => s.refresh !== localStorage.getItem(COOKIE_KEY));
    localStorage.removeItem(COOKIE_KEY);
    return accepted;
  }],
  ["post", "/auth/logout-all", ({ user }) => {
    db.sessions = db.sessions.filter((s) => s.user_id !== user.id);
    localStorage.removeItem(COOKIE_KEY);
    return accepted;
  }],
  ["get", "/auth/me", ({ user }) => publicUser(user)],

  ["patch", "/me", ({ user, body }) => ((user.name = body.name), publicUser(user))],
  ["post", "/me/avatar", async ({ user, body }) => {
    user.avatar_url = await readAsDataUrl(body.get("file"));
    return publicUser(user);
  }],
  ["patch", "/me/password", ({ user, body }) => {
    if (user.password !== scramble(body.current_password))
      throw new Fail(400, "VALIDATION_ERROR", "Password saat ini salah.");
    user.password = scramble(body.new_password);
    const current = localStorage.getItem(COOKIE_KEY);
    db.sessions = db.sessions.filter((s) => s.user_id !== user.id || s.refresh === current);
    return accepted;
  }],
  ["get", "/me/sessions", ({ user }) =>
    mine(db.sessions, user).map(({ refresh, ...s }) => ({
      ...s, is_current: refresh === localStorage.getItem(COOKIE_KEY),
    }))],

  ["get", "/services", () => SERVICES],

  ["get", "/prompt-histories", ({ user, query }) =>
    page(mine(db.histories, user).filter((h) =>
      (!query.service || h.service === query.service) &&
      (!query.search || h.title.toLowerCase().includes(query.search.toLowerCase()))), query)],
  ["post", "/prompt-histories", ({ user, body }) => {
    const row = { id: uid("his"), user_id: user.id, created_at: iso(Date.now()), ...body };
    db.histories.unshift(row);
    return row;
  }],
  ["post", "/prompt-histories/import", ({ user, body }) => {
    if (user.history_imported_at)
      throw new Fail(409, "CONFLICT", "Riwayat lama sudah pernah diimpor.");
    user.history_imported_at = iso(Date.now());
    const rows = body.entries.slice(0, 200).map((e) => ({ ...e, id: uid("his"), user_id: user.id }));
    db.histories.push(...rows);
    return { imported: rows.length };
  }],
  ["delete", "/prompt-histories/:id", ({ user, id }) => {
    own(db.histories, user, "id", id);
    db.histories = db.histories.filter((h) => h.id !== id);
    return accepted;
  }],
  ["delete", "/prompt-histories", ({ user }) => {
    db.histories = db.histories.filter((h) => h.user_id !== user.id);
    return accepted;
  }],

  ["post", "/uploads", ({ user, body }) => {
    const file = body.get("file");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10 * 1024 ** 2)
      throw new Fail(400, "VALIDATION_ERROR", "Foto harus JPG, PNG, atau WebP, maksimal 10 MB.");
    const row = { id: uid("upl"), user_id: user.id };
    db.uploads.push(row);
    return { upload_id: row.id };
  }],

  ["post", "/generations", ({ user, body }) => {
    const gen = createGeneration(user, body);
    return { id: gen.id, status: gen.status, images_reserved: gen.images_reserved,
      tokens_estimated: gen.tokens_estimated, quota: quotaOf(user) };
  }],
  ["get", "/generations", ({ user, query }) =>
    page(mine(db.generations, user).map(advance).filter((g) =>
      (!query.service || g.service === query.service) &&
      (!query.type || g.type === query.type) &&
      (!query.status || g.status === query.status) &&
      (!query.from || g.created_at >= query.from) &&
      (!query.to || g.created_at <= query.to)), query)],
  ["get", "/generations/:id", ({ user, id }) => advance(own(db.generations, user, "id", id))],
  ["post", "/generations/:id/cancel", ({ user, id }) => {
    const gen = advance(own(db.generations, user, "id", id));
    if (gen.status !== "queued")
      throw new Fail(409, "CONFLICT", "Proses sudah berjalan, tidak bisa dibatalkan.");
    gen.status = "cancelled";
    release(gen, gen.images_reserved, gen.tokens_estimated, "Dibatalkan");
    return gen;
  }],
  ["post", "/generations/:id/regenerate", ({ user, id }) => {
    const gen = createGeneration(user, own(db.generations, user, "id", id));
    return { id: gen.id, status: gen.status, quota: quotaOf(user) };
  }],
  ["get", "/generations/:id/assets/:sub/download", async ({ user, id, sub }) => {
    const asset = own(db.generations, user, "id", id).assets.find((a) => a.id === sub);
    if (!asset) throw new Fail(404, "NOT_FOUND", "Berkas tidak ditemukan.");
    return asset.url
      ? (await fetch(asset.url)).blob()
      : new Blob([asset.text_content], { type: "text/plain" });
  }],
  ["delete", "/generations/:id", ({ user, id }) => {
    own(db.generations, user, "id", id);
    db.generations = db.generations.filter((g) => g.id !== id);
    return accepted;
  }],

  ["get", "/usage/summary", ({ user }) => {
    const p = periodOf(user);
    const plan = planOf(subOf(user).plan_slug);
    return {
      ...quotaOf(user), image_quota: p.image_quota, token_quota: p.token_quota,
      images_used: p.images_used, tokens_used: p.tokens_used,
      daily_image_limit: plan.daily_image_limit, resets_at: p.period_end,
    };
  }],
  ["get", "/usage/history", ({ user, query }) => page(mine(db.ledger, user), query)],
  ["get", "/usage/estimate", ({ user, query }) => {
    const need = estimate(query.type, query.quality, query.size, Number(query.n));
    try {
      checkQuota(user, need);
      return { ...need, sufficient: true };
    } catch (error) {
      return { ...need, sufficient: false, reason: error.message };
    }
  }],

  ["get", "/billing/subscription", ({ user }) => {
    const { plan_slug, ...sub } = subOf(user);
    return { ...sub, plan: planOf(plan_slug) };
  }],
  ["post", "/billing/checkout", async ({ user, body }) => {
    const { plan, ...price } = quotePlan(user, body.plan_slug, body.voucher_code);
    const number = `DNM-${iso(Date.now()).slice(0, 10).replaceAll("-", "")}-${uid("x").slice(2, 7).toUpperCase()}`;
    const snap = price.total && await demoServer("/snap", { order_number: number, total: price.total, name: `Plan ${plan.name}` });
    if (DEMO_SERVER && price.total && !snap) throw new Fail(503, "SERVICE_UNAVAILABLE", "Midtrans sandbox belum bisa dihubungi. Coba lagi.");
    db.orders.unshift({
      id: uid("ord"), order_number: number, user_id: user.id, plan: { slug: plan.slug, name: plan.name },
      ...price, amount: price.total, tax: 0, status: "pending", payment_type: null,
      created_at: iso(Date.now()), paid_at: null, expired_at: iso(Date.now() + DAY),
    });
    if (!price.total) {
      settleOrder(user, db.orders[0], "voucher");
      return { order_number: number, status: "paid", snap_token: null, redirect_url: null };
    }
    return { order_number: number, status: "pending", snap_token: snap?.token ?? `mock-${number}`, redirect_url: null };
  }],
  ["post", "/billing/vouchers/check", ({ user, body }) => {
    const { voucher_code, subtotal, discount, total } = quotePlan(user, body.plan_slug, body.voucher_code);
    return { voucher_code, subtotal, discount, total };
  }],
  ["get", "/billing/orders", ({ user, query }) => page(mine(db.orders, user), query)],
  ["get", "/billing/orders/:id", async ({ user, id }) => {
    const order = own(db.orders, user, "order_number", id);
    if (order.status !== "pending") return order;
    const remote = await demoServer(`/status/${encodeURIComponent(id)}`);
    if (remote?.status === "paid") return settleOrder(user, order, remote.payment_type);
    if (remote?.status) order.status = remote.status;
    return order;
  }],
  ["post", "/billing/orders/:id/cancel", ({ user, id }) => {
    const order = own(db.orders, user, "order_number", id);
    if (order.status !== "pending") throw new Fail(409, "CONFLICT", "Order ini sudah selesai.");
    order.status = "cancelled";
    return order;
  }],
  ["get", "/billing/invoices", ({ user, query }) => page(mine(db.invoices, user), query)],
  ["get", "/billing/invoices/:id", ({ user, id }) => own(db.invoices, user, "id", id)],
  ["get", "/billing/invoices/:id/pdf", ({ user, id }) => {
    const inv = own(db.invoices, user, "id", id);
    return minimalPdf(["DESIGN NAIKMARKETING", `Invoice ${inv.invoice_number}`,
      ...inv.items.map((i) => `${i.name}  Rp ${i.price}`), `Total: Rp ${inv.total}`, "Status: LUNAS",
      "Dokumen contoh dari mode demo"]);
  }],

  ["get", "/notifications", ({ user, query }) => {
    const list = mine(db.notifications, user);
    const result = page(list, query);
    result.meta.unread = list.filter((n) => !n.read_at).length;
    return result;
  }],
  ["patch", "/notifications/read-all", ({ user }) => {
    mine(db.notifications, user).forEach((n) => (n.read_at ??= iso(Date.now())));
    return accepted;
  }],
  ["patch", "/notifications/:id/read", ({ user, id }) => {
    own(db.notifications, user, "id", id).read_at = iso(Date.now());
    return accepted;
  }],

  // Balasan admin dibuat sekaligus, tapi baru terlihat setelah waktunya lewat.
  ["get", "/support/messages", ({ user }) =>
    mine(db.support ?? [], user).filter((m) => Date.parse(m.created_at) <= Date.now())],
  ["post", "/support/messages", ({ user, body }) => {
    const text = String(body.body ?? "").trim();
    if (!text || text.length > 1000) throw new Fail(400, "VALIDATION_ERROR", "Pesan harus 1 sampai 1000 karakter.");
    const row = { id: uid("msg"), user_id: user.id, sender: "user", body: text, created_at: iso(Date.now()) };
    db.support ??= [];
    db.support.push(row, {
      id: uid("msg"), user_id: user.id, sender: "admin",
      body: "Ini balasan otomatis dari mode demo. Nanti admin membalas di sini.", created_at: iso(Date.now() + 2000),
    });
    return row;
  }],

  // Khusus demo: pengganti kotak masuk email dan webhook Midtrans.
  ["get", "/__mock/mails", () => db.mails.slice(0, 5), true],
  ["post", "/__mock/orders/:id/pay", ({ user, id }) =>
    settleOrder(user, own(db.orders, user, "order_number", id), "qris")],
].map(([method, path, handler, isPublic]) => ({
  method,
  handler,
  isPublic,
  pattern: new RegExp(`^${path.replace(/:(\w+)/g, "(?<$1>[^/]+)")}$`),
}));

function authenticate(config) {
  const [, id, exp] = String(config.headers.Authorization ?? "").replace("Bearer ", "").split(".");
  const user = db.users.find((u) => u.id === id);
  if (!user) throw new Fail(401, "UNAUTHENTICATED", "Silakan masuk lebih dulu.");
  if (Number(exp) < Date.now()) throw new Fail(401, "TOKEN_EXPIRED", "Sesi kedaluwarsa.");
  return user;
}

export default async function mockAdapter(config) {
  await new Promise((r) => setTimeout(r, mockOptions.latency));
  load();
  const respond = (status, data) => ({ status, statusText: "", data, headers: {}, config, request: null });
  try {
    const path = config.url.split("?")[0];
    const route = ROUTES.find((r) => r.method === config.method && r.pattern.test(path));
    if (!route) throw new Fail(404, "NOT_FOUND", `Endpoint ${path} tidak ada di mock.`);
    const params = route.pattern.exec(path).groups ?? {};
    const user = route.isPublic ? null : authenticate(config);
    if (user) updateSubscription(user);
    // Idempotency-Key yang sama mendapat jawaban yang sama, tanpa diproses ulang.
    const key = config.headers["Idempotency-Key"];
    if (key && replies.has(key)) return respond(200, structuredClone(replies.get(key)));
    const result = await route.handler({
      user,
      body: typeof config.data === "string" ? JSON.parse(config.data) : config.data,
      query: config.params ?? {},
      id: params.id && decodeURIComponent(params.id),
      sub: params.sub,
    });
    save();
    if (result instanceof Blob) return respond(200, result);
    if (key) replies.set(key, structuredClone({ success: true, data: result }));
    // Disalin supaya cache TanStack tidak memegang objek yang masih dimutasi mock.
    return respond(200, structuredClone(
      result?.meta && result.list
        ? { success: true, data: result.list, meta: result.meta }
        : { success: true, data: result },
    ));
  } catch (error) {
    if (!(error instanceof Fail)) throw error;
    const response = respond(error.status, {
      success: false,
      error: { code: error.code, message: error.message, details: error.details },
    });
    throw new AxiosError(error.message, String(error.status), config, null, response);
  }
}

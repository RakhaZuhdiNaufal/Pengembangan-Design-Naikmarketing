import path from "node:path";

// Semua konfigurasi dibaca dari environment (.env). Lihat .env.example.
const env = process.env;
const bool = (v, d = false) => (v === undefined || v === "" ? d : ["1", "true", "yes"].includes(String(v).toLowerCase()));
const num = (v, d) => (v === undefined || v === "" || Number.isNaN(Number(v)) ? d : Number(v));
// trust proxy untuk Express/rate-limit. Default false = IP diambil dari koneksi langsung
// (tidak bisa dipalsukan lewat header X-Forwarded-For). Set jumlah hop proxy bila app
// berada di belakang reverse proxy/hosting, mis. TRUST_PROXY=1.
const trustProxy = (v) => {
  if (v === undefined || v === "" || v === "false") return false;
  if (v === "true") return true;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 ? n : v; // angka hop, atau daftar IP/subnet
};

export const config = {
  env: env.NODE_ENV || "development",
  port: num(env.PORT, 3000),
  appUrl: env.APP_URL || "http://localhost:3000",
  frontendUrl: env.FRONTEND_URL || "http://localhost:5174",
  corsOrigins: (env.CORS_ORIGINS || env.FRONTEND_URL || "http://localhost:5174")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  uploadDir: path.resolve(env.UPLOAD_DIR || "uploads"),
  tokenTtlDays: num(env.TOKEN_TTL_DAYS, 30),
  trustProxy: trustProxy(env.TRUST_PROXY),

  midtrans: {
    serverKey: env.MIDTRANS_SERVER_KEY || "",
    clientKey: env.MIDTRANS_CLIENT_KEY || "",
    isProduction: bool(env.MIDTRANS_IS_PRODUCTION),
  },

  openai: { apiKey: env.OPENAI_API_KEY || "" },
  cloudflare: { accountId: env.CLOUDFLARE_ACCOUNT_ID || "", apiToken: env.CLOUDFLARE_API_TOKEN || "" },

  gemini: {
    apiKey: env.GEMINI_API_KEY || "",
  },

  mail: {
    host: env.SMTP_HOST || "",
    port: num(env.SMTP_PORT, 587),
    secure: bool(env.SMTP_SECURE),
    user: env.SMTP_USER || "",
    pass: env.SMTP_PASS || "",
    from: env.MAIL_FROM || "Design Naikmarketing <no-reply@naikmarketing.com>",
  },
};

export const isProd = config.env === "production";

// Cek isi .env saat server start. Error = server tidak dijalankan, warning = tetap jalan.
export function checkConfig() {
  const errors = [];
  const warnings = [];
  const isUrl = (v) => /^https?:\/\/[^\s/]+/i.test(v);

  if (!env.DATABASE_URL || !/^mysql:\/\//.test(env.DATABASE_URL)) errors.push("DATABASE_URL wajib diisi (format mysql://user:pass@host:3306/nama_db).");
  if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) errors.push("PORT harus angka 1-65535.");
  if (!isUrl(config.frontendUrl)) errors.push("FRONTEND_URL harus URL lengkap, mis. http://localhost:5174.");
  for (const o of config.corsOrigins) if (!isUrl(o)) errors.push(`CORS_ORIGINS berisi nilai tidak valid: ${o}`);
  if (!(config.tokenTtlDays > 0 && config.tokenTtlDays <= 365)) errors.push("TOKEN_TTL_DAYS harus 1-365.");

  const { serverKey, clientKey, isProduction } = config.midtrans;
  if (!serverKey || !clientKey) {
    (isProd ? errors : warnings).push("MIDTRANS_SERVER_KEY / MIDTRANS_CLIENT_KEY kosong: checkout belum bisa dipakai.");
  } else {
    const sandboxKey = serverKey.startsWith("SB-");
    if (isProduction && sandboxKey) errors.push("MIDTRANS_IS_PRODUCTION=true tetapi Server Key masih sandbox (SB-...).");
    if (!isProduction && !sandboxKey) warnings.push("MIDTRANS_IS_PRODUCTION=false tetapi Server Key bukan sandbox (SB-...).");
    if (sandboxKey !== clientKey.startsWith("SB-")) errors.push("Server Key dan Client Key Midtrans berasal dari environment berbeda.");
  }

  const { accountId, apiToken } = config.cloudflare;
  if ((accountId || apiToken) && !(/^[a-f0-9]{32}$/.test(accountId) && apiToken))
    warnings.push("CLOUDFLARE_ACCOUNT_ID harus 32 karakter dan CLOUDFLARE_API_TOKEN wajib diisi: generate gambar belum bisa dipakai.");

  const { host, port, secure } = config.mail;
  if (!host && !isProd) warnings.push("SMTP_HOST kosong: email tidak terkirim, kode OTP hanya tampil di console ini.");
  if (host && port === 465 && !secure) warnings.push("SMTP_PORT=465 biasanya butuh SMTP_SECURE=true.");
  if (host && port === 587 && secure) warnings.push("SMTP_PORT=587 biasanya butuh SMTP_SECURE=false.");

  if (isProd) {
    if (!config.frontendUrl.startsWith("https://")) errors.push("Di production FRONTEND_URL wajib https.");
    if (!config.mail.host) errors.push("SMTP_HOST wajib diisi di production: kode verifikasi pendaftaran dikirim lewat email.");
    if (config.trustProxy === false) warnings.push("TRUST_PROXY belum diset: rate limit memakai IP koneksi langsung. Set TRUST_PROXY=jumlah_proxy bila app di belakang reverse proxy/hosting.");
  }
  return { errors, warnings };
}

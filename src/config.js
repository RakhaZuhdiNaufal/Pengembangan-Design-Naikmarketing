import { getSettings } from "./api/public.js";

// Nilai cadangan. Yang berlaku datang dari GET /public/settings (panel admin).
export const CONFIG = {
  brandName: "Design Naikmarketing",
  tagline: "AI Design Studio",
  logoUrl: "/landing/brand/logo.png",
  accentColor: "",

  chatgptUrl: "https://chatgpt.com/",
  gptUrl: "",

  instagramUrl: "https://instagram.com/naikmarketing",
  instagramHandle: "@naikmarketing",
  facebookUrl: "https://facebook.com/naikmarketing",
  facebookHandle: "Naikmarketing",

  // Hanya untuk teks slide promo; harga plan datang dari GET /public/plans.
  price: "99.000",
  priceStrike: "700.000",

  affiliateUrl: "",
  affiliatePerSignup: 63000,
  showResellerTier: false,
  resellerPrice: "290.000",
  resellerStrike: "2.000.000",
  resellerPaymentUrl: "https://lynk.id/farhanalfaizi/2jdo8m166y2l",

  maintenanceMode: false,
  midtransClientKey: "",
  midtransMode: "sandbox",
};

const FROM_SETTINGS = {
  brandName: "brand_name",
  tagline: "tagline",
  logoUrl: "logo_url",
  accentColor: "accent_color",
  instagramUrl: "instagram_url",
  instagramHandle: "instagram_handle",
  facebookUrl: "facebook_url",
  facebookHandle: "facebook_handle",
  maintenanceMode: "maintenance_mode",
  midtransClientKey: "midtrans_client_key",
  midtransMode: "midtrans_mode",
};

// Menurunkan semua variabel aksen CSS dari satu warna brand (hex).
function applyAccent(hex) {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!match) return;
  const rgb = [0, 2, 4].map((i) => parseInt(match[1].slice(i, i + 2), 16));
  const mix = (target, p) => `rgb(${rgb.map((c) => Math.round(c + (target - c) * p)).join(",")})`;
  const list = rgb.join(", ");
  const style = document.createElement("style");
  const shared = `--accent:rgb(${list});--accent-rgb:${list};--accent-hover:${mix(255, 0.18)};--accent-deep:${mix(0, 0.3)}`;
  style.textContent = `:root:not(.theme-light){${shared};--accent-text:${mix(255, 0.6)};--accent-soft:rgba(${list},0.20);--border:rgba(${list},0.22);--border-strong:rgba(${list},0.42)}:root.theme-light{${shared};--accent-text:rgb(${list});--accent-soft:rgba(${list},0.08)}`;
  document.head.appendChild(style);
}

// Dipanggil sekali sebelum aplikasi dirender.
export async function loadConfig() {
  try {
    const settings = await getSettings();
    for (const [key, field] of Object.entries(FROM_SETTINGS))
      if (settings[field] != null && settings[field] !== "") CONFIG[key] = settings[field];
  } catch {
    // API mati tidak boleh ikut mematikan landing page; nilai cadangan dipakai.
  }
  applyAccent(CONFIG.accentColor);
  document.title = `${CONFIG.brandName} — ${CONFIG.tagline}`;
}

export function brandParts() {
  const words = CONFIG.brandName.trim().split(/\s+/);
  return { lead: words.slice(0, -1).join(" "), accent: words[words.length - 1] };
}

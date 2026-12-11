const cfg = (typeof window !== "undefined" && window.__DNM_CONFIG) || {};
const pick = (v, d) => (v === undefined || v === null || v === "" ? d : v);

export const CONFIG = {
  // Branding
  brandName: pick(cfg.brandName, "Design Naikmarketing"),
  tagline: pick(cfg.tagline, "Instant design studio"),
  logoUrl: pick(cfg.logoUrl, "/landing/brand/logo.png"),

  accentColor: pick(cfg.accentColor, ""),
  bgColor: pick(cfg.bgColor, ""),

  // Link
  paymentUrl: pick(
    cfg.paymentUrl,
    "https://lynk.id/farhanalfaizi/2jdo8m166y2l",
  ),
  affiliateUrl: pick(cfg.affiliateUrl, ""),

  // Link ChatGPT/GPT
  chatgptUrl: pick(cfg.chatgptUrl, "https://chatgpt.com/"),
  gptUrl: pick(cfg.gptUrl, ""),

  // Social (footer)
  instagramUrl: pick(cfg.instagramUrl, "https://instagram.com/brandmu"),
  instagramHandle: pick(cfg.instagramHandle, "@brandmu"),
  facebookUrl: pick(cfg.facebookUrl, "https://www.facebook.com/"),
  facebookHandle: pick(cfg.facebookHandle, "Design Naikmarketing"),

  // Harga (tampilan)
  price: pick(cfg.price, "90.000"),
  priceStrike: pick(cfg.priceStrike, "700.000"),
  affiliatePerSignup: Number(pick(cfg.affiliatePerSignup, 63000)),

  // Tier murah: Starter. Butuh link pembayaran sendiri — kalau masih sama
  // dengan paymentUrl, pembeli Starter bayar di halaman paket penuh.
  starterPrice: pick(cfg.starterPrice, "49.000"),
  starterStrike: pick(cfg.starterStrike, "250.000"),
  starterPaymentUrl: pick(cfg.starterPaymentUrl, ""),

  // Opsi bulanan. Belum punya link pembayaran sendiri: tombolnya masih
  // jatuh ke link tahunan, jadi isi *MonthlyPaymentUrl sebelum live.
  priceMonthly: pick(cfg.priceMonthly, "15.000"),
  priceMonthlyPaymentUrl: pick(cfg.priceMonthlyPaymentUrl, ""),
  starterPriceMonthly: pick(cfg.starterPriceMonthly, "9.000"),
  starterMonthlyPaymentUrl: pick(cfg.starterMonthlyPaymentUrl, ""),

  // Tier 2: Reseller
  showResellerTier: cfg.showResellerTier !== false, // Kartu reseller
  resellerPrice: pick(cfg.resellerPrice, "290.000"),
  resellerStrike: pick(cfg.resellerStrike, "2.000.000"),
  resellerPaymentUrl: pick(
    cfg.resellerPaymentUrl,
    pick(cfg.paymentUrl, "https://lynk.id/farhanalfaizi/2jdo8m166y2l"),
  ),

  // Login
  sheetCsvUrl: pick(cfg.sheetCsvUrl, ""),
  // Proxy auth server
  authEndpoint: pick(cfg.authEndpoint, ""),
  // Hash SHA-256 password
  loginPasswordHash: pick(
    cfg.loginPasswordHash,
    "963c3db89fe46ce864f484d91214378d1e5f52948afef6828d2ab28e479c90ee",
  ),

  // Kredensial Airtable
  airtable: cfg.airtable || null,
};

// Wordmark brand
export function brandParts() {
  const words = CONFIG.brandName.trim().split(/\s+/);
  if (words.length === 1) return { lead: "", accent: words[0] };
  return {
    lead: words.slice(0, -1).join(" "),
    accent: words[words.length - 1],
  };
}

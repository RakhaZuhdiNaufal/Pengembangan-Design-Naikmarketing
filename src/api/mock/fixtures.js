// Data contoh mode demo. Angka plan disalin dari spesifikasi 4.3; nilai finalnya
// diatur admin dan datang dari GET /public/plans.
const SQUARE = "1024x1024";
const PORTRAIT = "1024x1536";
const LANDSCAPE = "1536x1024";
const ALL_SIZES = [SQUARE, PORTRAIT, LANDSCAPE];

const service = (slug, name, capabilities) => ({
  id: `svc_${slug}`, slug, name, capabilities, allowed_sizes: ALL_SIZES,
  allowed_qualities: ["low", "medium", "high"],
});

export const SERVICES = [
  service("generate", "Generate Gambar", ["image"]),
  service("banner", "Design Feeds", ["image"]),
  service("carousel", "Carousel Feeds", ["image"]),
  service("gridfeed", "9 Feed Konsisten", ["image"]),
  service("thumbnail", "Youtube Thumbnail", ["image"]),
  service("typography", "Ads Typography", ["image"]),
  service("copywriting", "Copy Writing", ["text"]),
  service("facecard", "Face Card Analysis", []),
  service("menufb", "Menu F&B", ["image"]),
  service("logoaffiliate", "Logo", ["image", "image_edit"]),
  service("tryonaffiliate", "Try-On Produk Affiliate", ["image_edit"]),
  service("reviewaffiliate", "Review Produk Affiliate", ["image_edit"]),
  service("storyboardaffiliate", "Storyboard Affiliate", ["image"]),
];

const ALL_SERVICES = SERVICES.map((s) => s.slug);

export const PLANS = [
  {
    id: "pln_free", slug: "free", name: "Free", description: "Coba studio tanpa biaya.",
    badge: null, price: 0, strike_price: null, billing_period: "monthly",
    image_quota: 5, token_quota: 5000, daily_image_limit: 2, max_images_per_request: 1,
    max_output_tokens: 400, allowed_qualities: ["low"], allowed_sizes: [SQUARE],
    gallery_retention_days: 7, services: ["generate", "banner", "carousel", "thumbnail", "typography"],
  },
  {
    id: "pln_starter", slug: "starter", name: "Starter", description: "Untuk konten rutin harian.",
    badge: null, price: 99000, strike_price: null, billing_period: "monthly",
    image_quota: 50, token_quota: 80000, daily_image_limit: 10, max_images_per_request: 2,
    max_output_tokens: 800, allowed_qualities: ["low", "medium"], allowed_sizes: ALL_SIZES,
    gallery_retention_days: 30, services: ALL_SERVICES,
  },
  {
    id: "pln_pro", slug: "pro", name: "Pro", description: "Semua kualitas untuk tim kreatif.",
    badge: "Paling Populer", price: 249000, strike_price: null, billing_period: "monthly",
    image_quota: 150, token_quota: 220000, daily_image_limit: 25, max_images_per_request: 4,
    max_output_tokens: 1200, allowed_qualities: ["low", "medium", "high"], allowed_sizes: ALL_SIZES,
    gallery_retention_days: 90, services: ALL_SERVICES,
  },
  {
    id: "pln_business", slug: "business", name: "Business", description: "Volume besar, prioritas antrean.",
    badge: null, price: 2490000, strike_price: null, billing_period: "yearly",
    image_quota: 1500, token_quota: 2200000, daily_image_limit: 60, max_images_per_request: 4,
    max_output_tokens: 1600, allowed_qualities: ["low", "medium", "high"], allowed_sizes: ALL_SIZES,
    gallery_retention_days: 365, services: ALL_SERVICES,
  },
];

export const VOUCHERS = [
  { code: "HEMAT10", percent: 10 },
  { code: "GRATIS100", percent: 100 },
];

export const SETTINGS = {
  brand_name: "Design Naikmarketing",
  tagline: "AI Design Studio",
  logo_url: "/landing/brand/logo.png",
  accent_color: null,
  instagram_url: "https://instagram.com/naikmarketing",
  instagram_handle: "@naikmarketing",
  facebook_url: "https://facebook.com/naikmarketing",
  facebook_handle: "Naikmarketing",
  maintenance_mode: false,
  midtrans_client_key: "",
  midtrans_mode: "sandbox",
};

const samples = (dir, prefix) =>
  Array.from({ length: 20 }, (_, i) => `/landing/${dir}/${prefix}-${String(i + 1).padStart(2, "0")}.jpg`);

export const SAMPLE_IMAGES = {
  [SQUARE]: samples("ads-1x1", "ig"),
  [PORTRAIT]: samples("ads-typography", "typo"),
  [LANDSCAPE]: samples("ads-16x9", "yt"),
};

export const seedUsers = [
  { name: "User Starter", email: "user@contoh.local", password: "User12345", plan: "starter" },
  { name: "User Free", email: "bayar.uji@contoh.local", password: "Bayar12345", plan: "free" },
];

import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { s } from "../lib/validate.js";

// Nilai bawaan pengaturan publik (pengganti public/config.js). Bisa diubah admin lewat /admin/settings.
export const DEFAULT_SETTINGS = {
  brandName: "Design Naikmarketing",
  tagline: "AI Design Studio",
  logoUrl: "/landing/brand/logo.png",
  accentColor: "",
  bgColor: "",
  chatgptUrl: "https://chatgpt.com/",
  gptUrl: "",
  instagramUrl: "https://instagram.com/naikmarketing",
  instagramHandle: "@naikmarketing",
  facebookUrl: "https://facebook.com/naikmarketing",
  facebookHandle: "Naikmarketing",
  showResellerTier: false,
  affiliatePerSignup: 63000,
};

const colorOrEmpty = z.union([z.literal(""), s.hexColor]);

// Hanya key di bawah ini yang boleh diubah; key lain ditolak.
export const settingsSchema = z
  .object({
    brandName: z.string().trim().min(2).max(60),
    tagline: z.string().trim().max(120),
    logoUrl: s.pathOrUrl,
    accentColor: colorOrEmpty,
    bgColor: colorOrEmpty,
    chatgptUrl: s.urlOrEmpty,
    gptUrl: s.urlOrEmpty,
    instagramUrl: s.urlOrEmpty,
    instagramHandle: z.string().trim().max(60),
    facebookUrl: s.urlOrEmpty,
    facebookHandle: z.string().trim().max(60),
    showResellerTier: z.boolean(),
    affiliatePerSignup: s.money,
  })
  .partial()
  .strict();

export async function getSettings() {
  const rows = await prisma.appSetting.findMany();
  const out = { ...DEFAULT_SETTINGS };
  for (const r of rows) if (r.key in DEFAULT_SETTINGS) out[r.key] = r.value;
  return out;
}

// `patch` harus sudah lolos settingsSchema.
export async function updateSettings(patch) {
  const entries = Object.entries(patch).filter(([, v]) => v !== undefined);
  await prisma.$transaction(
    entries.map(([key, value]) => prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } })),
  );
  return getSettings();
}

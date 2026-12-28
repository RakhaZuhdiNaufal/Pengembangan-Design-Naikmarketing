// API untuk frontend-user. Kontraknya mengikuti src/api/ di branch frontend-user.
import { Router } from "express";
import { prisma } from "../../lib/prisma.js";
import { ah, HttpError } from "../../lib/errors.js";
import { requireSession } from "../../middleware/auth.js";
import { config } from "../../config.js";
import { getSettings } from "../../services/settings.js";
import { publicPlan } from "../../services/subscriptions.js";
import authRoutes from "./auth.js";
import billingRoutes from "./billing.js";
import notificationRoutes from "./notifications.js";
import studioRoutes from "./studio.js";

// Belum dibuat. Dipasang sebelum pemeriksaan JSON karena sebagian berupa upload file.
export const unavailable = Router();
unavailable.post(["/generations", "/generations/:id/regenerate", "/uploads"], (_req, _res, next) =>
  next(new HttpError(501, "Fitur ini belum tersedia di server.")),
);

const r = Router();

r.get(
  "/public/settings",
  ah(async (_req, res) => {
    const x = await getSettings();
    res.json({
      data: {
        brand_name: x.brandName,
        tagline: x.tagline,
        logo_url: x.logoUrl,
        accent_color: x.accentColor || null,
        instagram_url: x.instagramUrl,
        instagram_handle: x.instagramHandle,
        facebook_url: x.facebookUrl,
        facebook_handle: x.facebookHandle,
        maintenance_mode: false,
        midtrans_client_key: config.midtrans.clientKey,
        midtrans_mode: config.midtrans.isProduction ? "production" : "sandbox",
      },
    });
  }),
);

r.get(
  "/public/plans",
  ah(async (_req, res) => {
    const plans = await prisma.plan.findMany({ where: { isActive: true }, orderBy: { price: "asc" } });
    res.json({ data: plans.map(publicPlan) });
  }),
);

r.use(authRoutes);
r.use(requireSession);

// Belum ada generate, jadi daftarnya memang kosong.
r.get("/generations", (_req, res) =>
  res.json({ data: [], meta: { page: 1, limit: 20, total: 0, total_pages: 0 } }),
);
r.use(studioRoutes);
r.use(billingRoutes);
r.use(notificationRoutes);

export default r;

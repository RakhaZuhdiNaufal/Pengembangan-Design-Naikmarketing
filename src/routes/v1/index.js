// API untuk frontend-user. Kontraknya mengikuti src/api/ di branch frontend-user.
import { Router } from "express";
import { prisma } from "../../lib/prisma.js";
import { ah } from "../../lib/errors.js";
import { requireSession } from "../../middleware/auth.js";
import { config } from "../../config.js";
import { getSettings } from "../../services/settings.js";
import { publicPlan } from "../../services/subscriptions.js";
import authRoutes from "./auth.js";
import billingRoutes from "./billing.js";
import generationRoutes from "./generations.js";
import notificationRoutes from "./notifications.js";
import studioRoutes from "./studio.js";
import supportRoutes from "./support.js";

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
r.use(generationRoutes);
r.use(studioRoutes);
r.use(billingRoutes);
r.use(notificationRoutes);
r.use(supportRoutes);

export default r;

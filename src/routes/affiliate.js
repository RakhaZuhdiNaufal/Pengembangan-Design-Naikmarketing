import { Router } from "express";
import { randomBytes } from "node:crypto";
import { prisma } from "../lib/prisma.js";
import { ah, notFound } from "../lib/errors.js";
import { requireAuth, requireActive } from "../middleware/auth.js";
import { getSettings } from "../services/settings.js";
import { config } from "../config.js";

const r = Router();
r.use("/affiliate", requireAuth);

async function summary(aff) {
  const [referrals, grouped] = await Promise.all([
    prisma.user.count({ where: { referredById: aff.id } }),
    prisma.affiliateCommission.groupBy({ by: ["status"], where: { affiliateId: aff.id }, _sum: { amount: true }, _count: true }),
  ]);
  const by = Object.fromEntries(grouped.map((g) => [g.status, { count: g._count, amount: g._sum.amount || 0 }]));
  return {
    code: aff.code,
    link: `${config.frontendUrl}/?ref=${aff.code}`,
    commission_per_sale: aff.commissionAmount,
    referrals,
    commissions: by,
  };
}

r.get(
  "/affiliate/me",
  ah(async (req, res) => {
    const aff = await prisma.affiliate.findUnique({ where: { userId: req.user.id } });
    if (!aff) throw notFound("Kamu belum bergabung di program affiliate.");
    res.json(await summary(aff));
  }),
);

// Gabung affiliate (hanya akun yang sudah aktif/bayar)
r.post(
  "/affiliate/join",
  requireActive,
  ah(async (req, res) => {
    let aff = await prisma.affiliate.findUnique({ where: { userId: req.user.id } });
    if (!aff) {
      const settings = await getSettings();
      const base = req.user.name.replace(/[^a-z0-9]/gi, "").slice(0, 6).toUpperCase() || "DNM";
      aff = await prisma.affiliate.create({
        data: {
          userId: req.user.id,
          code: `${base}${randomBytes(2).toString("hex").toUpperCase()}`,
          commissionAmount: Number(settings.affiliatePerSignup) || 0,
        },
      });
    }
    res.status(201).json(await summary(aff));
  }),
);

export default r;

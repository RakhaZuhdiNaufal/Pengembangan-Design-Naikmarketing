import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { ah } from "../lib/errors.js";
import { getSettings } from "../services/settings.js";
import { config } from "../config.js";
import { snapJsUrl } from "../lib/midtrans.js";

const r = Router();

// Konfigurasi publik untuk landing & studio (brand, link, harga, kunci publik Midtrans).
r.get(
  "/config",
  ah(async (_req, res) => {
    const [settings, products] = await Promise.all([
      getSettings(),
      prisma.product.findMany({ where: { isActive: true }, orderBy: { price: "asc" } }),
    ]);
    const regular = products.find((p) => p.code === "regular");
    const reseller = products.find((p) => p.code === "reseller");
    res.json({
      ...settings,
      price: regular?.price ?? null,
      priceStrike: regular?.strikePrice ?? null,
      resellerPrice: reseller?.price ?? null,
      resellerStrike: reseller?.strikePrice ?? null,
      midtrans: { clientKey: config.midtrans.clientKey, snapJsUrl, isProduction: config.midtrans.isProduction },
    });
  }),
);

// Pembelian terbaru yang ASLI (pengganti notifikasi palsu di landing). Email disamarkan.
r.get(
  "/recent-purchases",
  ah(async (_req, res) => {
    const orders = await prisma.order.findMany({
      where: { status: "paid" },
      orderBy: { paidAt: "desc" },
      take: 10,
      select: { paidAt: true, user: { select: { email: true } }, product: { select: { name: true } } },
    });
    res.json({
      data: orders.map((o) => {
        const [name, domain] = o.user.email.split("@");
        return { email: `${name.slice(0, 3)}*****@${domain}`, product: o.product.name, paid_at: o.paidAt };
      }),
    });
  }),
);

export default r;

import express from "express";
import cors from "cors";
import helmet from "helmet";
import { Prisma } from "@prisma/client";
import { config, isProd } from "./config.js";
import docsRoutes from "./docs/index.js";
import { HttpError } from "./lib/errors.js";
import authRoutes from "./routes/auth.js";
import paymentRoutes from "./routes/payments.js";
import historyRoutes from "./routes/histories.js";
import publicRoutes from "./routes/public.js";
import affiliateRoutes from "./routes/affiliate.js";
import adminRoutes from "./routes/admin.js";
import uploadRoutes from "./routes/v1/uploads.js";
import v1Routes from "./routes/v1/index.js";
import { envelope } from "./routes/v1/envelope.js";
import { AVATAR_DIR } from "./services/avatars.js";
import { GENERATION_DIR } from "./services/generations.js";

export function createApp() {
  const app = express();
  app.set("trust proxy", config.trustProxy); // dari TRUST_PROXY (.env); default false agar IP tak bisa dipalsukan
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(
    cors({
      origin(origin, cb) {
        // Tanpa origin = server-ke-server (mis. webhook Midtrans, curl)
        if (!origin || config.corsOrigins.includes(origin)) return cb(null, true);
        cb(null, false);
      },
      credentials: true, // cookie refresh token /api/v1
    }),
  );
  // Foto profil dan hasil generate dibuka lewat <img> dari domain frontend. Nama filenya acak dan tidak pernah dipakai ulang.
  for (const [url, dir] of [["/uploads/avatars", AVATAR_DIR], ["/uploads/generations", GENERATION_DIR]]) {
    app.use(
      url,
      express.static(dir, {
        index: false, redirect: false, maxAge: "1y", immutable: true,
        setHeaders: (res) => res.set("Cross-Origin-Resource-Policy", "cross-origin"),
      }),
    );
  }
  app.use("/api/v1", envelope, uploadRoutes);
  // Body yang dikirim harus JSON
  app.use((req, res, next) => {
    const hasBody = Number(req.get("content-length") || 0) > 0 || req.get("transfer-encoding");
    if (["POST", "PUT", "PATCH"].includes(req.method) && hasBody && !req.is("application/json")) {
      return res.status(415).json({ message: "Body harus berformat JSON (Content-Type: application/json)." });
    }
    next();
  });
  app.use("/api/v1/prompt-histories/import", express.json({ limit: "10mb" })); // sampai 200 riwayat sekaligus
  app.use(express.json({ limit: "2mb" }));

  app.get("/", (_req, res) => res.json({ name: "Design Naikmarketing API", status: "ok" }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok", time: new Date().toISOString() }));

  if (!isProd) app.use("/api/docs", docsRoutes); // daftar endpoint admin tidak dibuka untuk umum
  app.use("/api/v1", v1Routes);
  const api = express.Router();
  api.use(authRoutes);
  api.use(publicRoutes);
  api.use(paymentRoutes);
  api.use(historyRoutes);
  api.use(affiliateRoutes);
  api.use(adminRoutes);
  app.use("/api", api);

  app.use((_req, res) => res.status(404).json({ message: "Endpoint tidak ditemukan." }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ message: err.message, ...err.extra });
    if (err.type === "entity.parse.failed") return res.status(400).json({ message: "Body JSON tidak valid (cek tanda kutip/koma)." });
    if (err.type === "entity.too.large") return res.status(413).json({ message: "Data terlalu besar." });
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (err.code === "P2002") {
        const field = [].concat(err.meta?.target || []).join(", ");
        return res.status(409).json({ message: `Data sudah ada (duplikat)${field ? ": " + field : ""}.` });
      }
      if (err.code === "P2025") return res.status(404).json({ message: "Data tidak ditemukan." });
      if (err.code === "P2003") return res.status(409).json({ message: "Data masih dipakai data lain." });
      if (err.code === "P2000") return res.status(400).json({ message: "Isi data terlalu panjang." });
    }
    if (err instanceof Prisma.PrismaClientValidationError) {
      console.error(err);
      return res.status(400).json({ message: "Data tidak valid." });
    }
    if (err instanceof Prisma.PrismaClientInitializationError) {
      console.error(err.message);
      return res.status(503).json({ message: "Database tidak bisa dihubungi. Coba lagi nanti." });
    }
    console.error(err);
    res.status(500).json({ message: "Terjadi kesalahan di server.", ...(isProd ? {} : { detail: err.message }) });
  });

  return app;
}

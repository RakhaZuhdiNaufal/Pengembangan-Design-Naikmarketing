import rateLimit from "express-rate-limit";
import { config } from "../config.js";

// Batas request per IP. Dimatikan saat NODE_ENV=test.
export const limiter = (limit, windowMinutes = 1) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip: () => config.env === "test",
    message: { message: "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi." },
  });

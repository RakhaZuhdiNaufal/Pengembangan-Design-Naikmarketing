// Endpoint yang menerima file (multipart). Dipasang sebelum pemeriksaan JSON di app.js.
import { Router } from "express";
import multer from "multer";
import { ah, badRequest, HttpError } from "../../lib/errors.js";
import { requireSession } from "../../middleware/auth.js";
import { limiter } from "../../middleware/rateLimit.js";
import { saveAvatar } from "../../services/avatars.js";
import { saveUpload } from "../../services/generations.js";
import { account } from "./auth.js";

const r = Router();

// Satu file di field "file", dibaca ke memori dengan batas ukuran.
function oneFile(maxMb) {
  const read = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxMb * 1024 * 1024, files: 1, fields: 5, fieldSize: 1024 },
  }).single("file");
  return (req, res, next) =>
    read(req, res, (err) => {
      if (err?.code === "LIMIT_FILE_SIZE") return next(new HttpError(413, `Ukuran file maksimal ${maxMb} MB.`));
      if (err) return next(badRequest("File gagal dibaca. Coba unggah ulang."));
      next(req.file ? undefined : badRequest("Pilih file lebih dulu."));
    });
}

r.post(
  "/me/avatar",
  requireSession,
  limiter(20, 15),
  oneFile(2),
  ah(async (req, res) => res.json({ data: await account(await saveAvatar(req.user.id, req.file.buffer)) })),
);

// Foto produk untuk edit foto.
r.post(
  "/uploads",
  requireSession,
  limiter(30, 15),
  oneFile(10),
  ah(async (req, res) => res.status(201).json({ data: { upload_id: (await saveUpload(req.user.id, req.file.buffer)).id } })),
);

export default r;

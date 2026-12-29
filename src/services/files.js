// File gambar di UPLOAD_DIR. Namanya acak dan tidak pernah dipakai ulang.
import { randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { badRequest } from "../lib/errors.js";

const MIME = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

// Jenis file dibaca dari isinya, karena nama dan Content-Type dari browser bisa dipalsukan.
function imageExt(buf) {
  if (buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "jpg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP") return "webp";
  return null;
}

export async function saveImage(dir, buf) {
  const ext = imageExt(buf);
  if (!ext) throw badRequest("Foto harus JPG, PNG, atau WebP.");
  const file = `${randomBytes(16).toString("hex")}.${ext}`;
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, file), buf);
  return { file, mime: MIME[ext] };
}

export const removeFile = (dir, file) =>
  unlink(path.join(dir, file)).catch((e) => e.code !== "ENOENT" && console.warn("[file] gagal menghapus:", e.message));

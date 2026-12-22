// Membuat gambar lewat OpenAI Image API (pakai fetch bawaan Node).
// Dokumentasi: https://developers.openai.com/api/docs/guides/image-generation
import { config } from "../config.js";
import { HttpError } from "./errors.js";

// gpt-image-1 di spesifikasi sudah dimatikan OpenAI per 23 Oktober 2026.
const MODEL = "gpt-image-2.6-flare";

// size: 1024x1024 | 1024x1536 | 1536x1024, quality: low | medium | high.
// → { data: Buffer JPEG, tokens: pemakaian aktual }. Setiap panggilan yang berhasil berbayar.
export async function generateImage({ prompt, size, quality }) {
  if (!config.openai.apiKey) throw new HttpError(503, "Generate gambar belum dikonfigurasi (OPENAI_API_KEY kosong).");
  const res = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.openai.apiKey}` },
    body: JSON.stringify({ model: MODEL, prompt, size, quality, n: 1, output_format: "jpeg" }),
    signal: AbortSignal.timeout(170_000),
  });
  const body = await res.json().catch(() => ({}));
  const image = body.data?.[0]?.b64_json;
  if (res.ok && image) return { data: Buffer.from(image, "base64"), tokens: body.usage?.total_tokens ?? 0 };

  const code = body.error?.code;
  console.error("[openai] gagal", res.status, code, body.error?.type);
  if (code === "moderation_blocked")
    throw new HttpError(422, "Isian melanggar kebijakan konten. Ubah isiannya lalu coba lagi.", { code: "CONTENT_REJECTED" });
  if (["insufficient_quota", "billing_hard_limit_reached"].includes(code)) throw new HttpError(503, "Saldo OpenAI habis.");
  if ([401, 403].includes(res.status)) throw new HttpError(503, "Akses OpenAI ditolak. Periksa API key dan verifikasi organisasinya.");
  throw new HttpError(502, "Gambar gagal dibuat. Coba lagi.");
}

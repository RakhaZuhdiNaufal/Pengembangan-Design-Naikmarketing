// Gambar dan teks lewat OpenAI (pakai fetch bawaan Node). Setiap panggilan yang berhasil berbayar.
// Dokumentasi: https://developers.openai.com/api/docs/guides/image-generation
import { config } from "../config.js";
import { HttpError } from "./errors.js";

// gpt-image-1 di spesifikasi sudah dimatikan OpenAI per 23 Oktober 2026.
const IMAGE_MODEL = "gpt-image-2.6-flare";
const TEXT_MODEL = "gpt-6-luna";

async function call(path, payload) {
  if (!config.openai.apiKey) throw new HttpError(503, "Generate gambar belum dikonfigurasi (OPENAI_API_KEY kosong).");
  const isForm = payload instanceof FormData;
  const res = await fetch(`https://api.openai.com/v1/${path}`, {
    method: "POST",
    headers: { ...(isForm ? {} : { "Content-Type": "application/json" }), Authorization: `Bearer ${config.openai.apiKey}` },
    body: isForm ? payload : JSON.stringify(payload),
    signal: AbortSignal.timeout(170_000),
  });
  const body = await res.json().catch(() => ({}));
  if (res.ok) return body;

  const code = body.error?.code;
  console.error("[openai] gagal", res.status, code, body.error?.type);
  if (code === "moderation_blocked")
    throw new HttpError(422, "Isian melanggar kebijakan konten. Ubah isiannya lalu coba lagi.", { code: "CONTENT_REJECTED" });
  if (["insufficient_quota", "billing_hard_limit_reached"].includes(code)) throw new HttpError(503, "Saldo OpenAI habis.");
  if ([401, 403].includes(res.status)) throw new HttpError(503, "Akses OpenAI ditolak. Periksa API key dan verifikasi organisasinya.");
  throw new HttpError(502, "Hasil gagal dibuat. Coba lagi.");
}

// size: 1024x1024 | 1024x1536 | 1536x1024, quality: low | medium | high.
// `photos` = foto acuan untuk edit: [{ data: Buffer, mime }]. → { data: Buffer JPEG, tokens: pemakaian aktual }
export async function generateImage({ prompt, size, quality, photos = [] }) {
  const fields = { model: IMAGE_MODEL, prompt, size, quality, n: 1, output_format: "jpeg" };
  let body;
  if (photos.length) {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.append(key, String(value));
    for (const p of photos) form.append("image[]", new Blob([p.data], { type: p.mime }), `foto.${p.mime.split("/")[1]}`);
    body = await call("images/edits", form);
  } else body = await call("images/generations", fields);
  const image = body.data?.[0]?.b64_json;
  if (!image) throw new HttpError(502, "Hasil gagal dibuat. Coba lagi.");
  return { data: Buffer.from(image, "base64"), tokens: body.usage?.total_tokens ?? 0 };
}

export async function generateText({ system, prompt, maxTokens }) {
  const body = await call("chat/completions", {
    model: TEXT_MODEL,
    messages: [{ role: "system", content: system }, { role: "user", content: prompt }],
    max_completion_tokens: maxTokens,
    reasoning_effort: "none",
  });
  const text = body.choices?.[0]?.message?.content?.trim();
  if (!text) throw new HttpError(502, "Hasil gagal dibuat. Coba lagi.");
  return { text, tokens: body.usage?.total_tokens ?? null };
}

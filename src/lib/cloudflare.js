// Gambar dan teks lewat Cloudflare Workers AI. Ada jatah gratis harian (reset 00.00 UTC).
// Dokumentasi: https://developers.cloudflare.com/workers-ai/
import { config } from "../config.js";
import { HttpError } from "./errors.js";

const IMAGE_MODEL = "@cf/black-forest-labs/flux-2-klein-4b";
const TEXT_MODEL = "@cf/google/gemma-4-26b-a4b-it";

async function call(path, init) {
  const { accountId, apiToken } = config.cloudflare;
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/${path}`, {
    method: "POST",
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${apiToken}` },
    signal: AbortSignal.timeout(120_000),
  });
  const body = await res.json().catch(() => ({}));
  if (res.ok) return body;

  const error = body.errors?.[0];
  console.error("[cloudflare] gagal", res.status, error?.code, error?.message);
  if (/output has been flagged/i.test(error?.message))
    throw new HttpError(422, "Gambarnya tertahan filter keamanan. Coba lagi atau ubah isiannya.", { code: "CONTENT_REJECTED", outputFlagged: true });
  if (/nsfw|flagged|safety/i.test(error?.message))
    throw new HttpError(422, "Isian melanggar kebijakan konten. Ubah isiannya lalu coba lagi.", { code: "CONTENT_REJECTED" });
  if (/daily free allocation/i.test(error?.message)) throw new HttpError(503, "Jatah generate hari ini sudah habis. Coba lagi besok.");
  if ([401, 403].includes(res.status)) throw new HttpError(503, "Akses Cloudflare ditolak. Periksa Account ID dan API token.");
  throw new HttpError(502, "Hasil gagal dibuat. Coba lagi.");
}

// Filter hasil kadang menahan gambar yang wajar: prompt yang sama bisa lolos di percobaan berikutnya, jadi diulang sekali.
export const generateImage = (input) =>
  requestImage(input).catch((e) => {
    if (e.extra?.outputFlagged) return requestImage(input);
    throw e;
  });

// Bentuknya sama dengan openai.js. Model ini tidak punya pilihan kualitas dan tidak melaporkan token.
// `photos` = foto acuan untuk edit: [{ data: Buffer, mime }].
async function requestImage({ prompt, size, photos = [] }) {
  const [width, height] = size.split("x");
  const form = new FormData();
  for (const [key, value] of Object.entries({ prompt, width, height })) form.append(key, value);
  photos.forEach((p, i) => form.append(`input_image_${i}`, new Blob([p.data], { type: p.mime }), "foto"));
  const image = (await call(`run/${IMAGE_MODEL}`, { body: form })).result?.image;
  if (!image) throw new HttpError(502, "Hasil gagal dibuat. Coba lagi.");
  return { data: Buffer.from(image, "base64"), tokens: null };
}

export async function generateText({ system, prompt, maxTokens }) {
  const body = await call("v1/chat/completions", {
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: TEXT_MODEL,
      messages: [{ role: "system", content: system }, { role: "user", content: prompt }],
      max_completion_tokens: maxTokens,
      chat_template_kwargs: { enable_thinking: false }, // tanpa ini batas token habis untuk proses berpikir
    }),
  });
  const text = body.choices?.[0]?.message?.content?.trim();
  if (!text) throw new HttpError(502, "Hasil gagal dibuat. Coba lagi.");
  return { text, tokens: body.usage?.total_tokens ?? null };
}

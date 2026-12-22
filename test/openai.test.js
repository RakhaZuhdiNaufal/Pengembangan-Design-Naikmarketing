// Uji pembuatan gambar. OpenAI disimulasikan, tidak ada request keluar dan tidak ada biaya.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.OPENAI_API_KEY = "kunci-tes";
const { generateImage } = await import("../src/lib/openai.js");

const input = { prompt: "kopi", size: "1024x1536", quality: "medium" };
let sent;
const reply = (body, status = 200) => {
  globalThis.fetch = async (url, init) => {
    sent = { url, auth: init.headers.Authorization, body: JSON.parse(init.body) };
    return Response.json(body, { status });
  };
};

test("gambar dikembalikan, prompt, ukuran, dan kualitas diteruskan", async () => {
  reply({ data: [{ b64_json: "aGFsbw==" }], usage: { total_tokens: 1200 } });
  const image = await generateImage(input);
  assert.equal(image.data.toString(), "halo");
  assert.equal(image.tokens, 1200);
  assert.equal(sent.auth, "Bearer kunci-tes");
  assert.deepEqual({ ...sent.body, model: undefined }, { ...input, n: 1, output_format: "jpeg", model: undefined });
});

test("setiap kegagalan menjadi error yang jelas", async () => {
  reply({ error: { code: "moderation_blocked" } }, 400);
  await assert.rejects(generateImage(input), (e) => e.status === 422 && e.extra.code === "CONTENT_REJECTED");
  reply({ error: { code: "insufficient_quota" } }, 429);
  await assert.rejects(generateImage(input), { status: 503, message: "Saldo OpenAI habis." });
  reply({ error: { code: "invalid_api_key" } }, 401);
  await assert.rejects(generateImage(input), { status: 503 });
  reply({ data: [] });
  await assert.rejects(generateImage(input), { status: 502 });
});

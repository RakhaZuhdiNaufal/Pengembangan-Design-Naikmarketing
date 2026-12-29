// Uji pembuatan gambar dan teks. OpenAI disimulasikan, tidak ada request keluar dan tidak ada biaya.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.OPENAI_API_KEY = "kunci-tes";
const { generateImage, generateText } = await import("../src/lib/openai.js");

const input = { prompt: "kopi", size: "1024x1536", quality: "medium" };
let sent;
const reply = (body, status = 200) => {
  globalThis.fetch = async (url, init) => {
    sent = { url, auth: init.headers.Authorization, body: init.body instanceof FormData ? init.body : JSON.parse(init.body) };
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

test("edit foto mengirim fotonya sebagai form", async () => {
  reply({ data: [{ b64_json: "aGFsbw==" }] });
  await generateImage({ ...input, photos: [{ data: Buffer.from("foto"), mime: "image/png" }] });
  assert.match(sent.url, /\/images\/edits$/);
  assert.equal(sent.body.get("prompt"), "kopi");
  assert.equal(await sent.body.get("image[]").text(), "foto");
});

test("teks dikembalikan beserta tokennya", async () => {
  reply({ choices: [{ message: { content: " Ngopi yuk " } }], usage: { total_tokens: 90 } });
  assert.deepEqual(await generateText({ system: "singkat", prompt: "kopi", maxTokens: 500 }), { text: "Ngopi yuk", tokens: 90 });
  assert.equal(sent.body.max_completion_tokens, 500);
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

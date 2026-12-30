// Mencocokkan request dan response di tes dengan dokumentasi Swagger (src/docs/).
import assert from "node:assert/strict";
import Ajv from "ajv/dist/2020.js";
import { openapi } from "../src/docs/index.js";

const ajv = new Ajv({
  strict: false,
  allErrors: true,
  formats: { "date-time": (v) => !Number.isNaN(Date.parse(v)), email: /^\s*\S+@\S+\s*$/, password: true, binary: true },
});

// Field yang tidak tercantum di dokumentasi dianggap salah, supaya field baru ikut didokumentasikan.
const strict = (node) => {
  if (Array.isArray(node)) return node.map(strict);
  if (!node || typeof node !== "object") return node;
  const out = Object.fromEntries(Object.entries(node).map(([k, v]) => [k, ["const", "enum", "examples", "required"].includes(k) ? v : strict(v)]));
  return node.type === "object" && node.properties && !("additionalProperties" in node) ? { ...out, additionalProperties: false } : out;
};
const components = strict({ schemas: openapi.components.schemas });
const cache = new Map();

export function assertMatches(schema, value, label) {
  if (!cache.has(schema)) cache.set(schema, ajv.compile({ ...strict(schema), components }));
  const validate = cache.get(schema);
  assert.ok(validate(value), `${label} tidak sesuai dokumentasi: ${ajv.errorsText(validate.errors)}`);
}

const routes = Object.entries(openapi.paths).map(([path, ops]) => ({
  ops,
  params: path.split("{").length,
  pattern: new RegExp(`^${path.replace(/\{\w+\}/g, "[^/]+")}$`),
}));
routes.sort((a, b) => a.params - b.params); // alamat tetap lebih dulu, mis. /histories/import sebelum /histories/{id}

// Yang diterima server harus sesuai dokumentasi, dan semua jawaban harus terdokumentasi.
function checkCall(method, path, status, type, received, sent) {
  const op = routes.find((r) => r.pattern.test(path) && r.ops[method])?.ops[method];
  if (!op) return; // alamat yang memang tidak ada
  // Body rusak ke endpoint tanpa body: dijelaskan sekali di pembuka dokumentasi.
  if (!op.requestBody && [400, 413, 415].includes(status) && !op.responses[status]) return;
  const label = `${method.toUpperCase()} ${path} (${status})`;
  const content = op.responses[status]?.content;
  assert.ok(content, `${label}: status ini belum didokumentasikan`);
  assert.ok(content[type], `${label}: jenis isi ${type} belum didokumentasikan`);
  if (received !== undefined) assertMatches(content[type].schema, received, `Response ${label}`);
  const bodySchema = op.requestBody?.content["application/json"]?.schema;
  if (status < 300 && bodySchema && sent !== undefined) assertMatches(bodySchema, sent, `Request ${label}`);
}

// fetch untuk tes: setiap panggilan ke API dicocokkan dengan dokumentasi.
const realFetch = globalThis.fetch;
export async function checkedFetch(url, init = {}) {
  const res = await realFetch(url, init);
  const { hostname, pathname } = new URL(url);
  if (!["localhost", "127.0.0.1"].includes(hostname)) return res;
  const type = (res.headers.get("content-type") ?? "").split(";")[0];
  const received = type === "application/json" ? await res.clone().json() : undefined;
  const sent = typeof init.body === "string" && res.ok ? JSON.parse(init.body) : undefined;
  checkCall((init.method ?? "GET").toLowerCase(), pathname.replace(/(.)\/$/, "$1"), res.status, type, received, sent);
  return res;
}

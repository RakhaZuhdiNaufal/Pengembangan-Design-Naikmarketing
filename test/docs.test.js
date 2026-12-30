// Memastikan dokumentasi Swagger valid dan mencakup semua endpoint.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import SwaggerParser from "@apidevtools/swagger-parser";

// Dicatat sebelum diubah: nilai rahasia dari .env tidak boleh muncul di dokumentasi.
const secrets = Object.entries(process.env).filter(
  ([k, v]) => /^(DATABASE_URL|ADMIN_|MIDTRANS_.*KEY|OPENAI_|CLOUDFLARE_|SMTP_(HOST|USER|PASS)|GEMINI_)/.test(k) && v.length >= 6,
);
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || "mysql://root:@localhost:3306/design_naikmarketing_test";
process.env.SMTP_HOST = "";
process.env.NODE_ENV = "test";
const { createApp } = await import("../src/app.js");
const { prisma } = await import("../src/lib/prisma.js");
const { openapi } = await import("../src/docs/index.js");
const { assertMatches } = await import("./spec.js");

const app = createApp();
const operations = Object.entries(openapi.paths).flatMap(([path, ops]) => Object.entries(ops).map(([method, op]) => ({ key: `${method.toUpperCase()} ${path}`, method, path, op })));

// Semua endpoint yang benar-benar terpasang di Express, termasuk dari router di dalam router.
function routesOf(stack, prefix = "") {
  return stack.flatMap((layer) => {
    if (layer.route) {
      const path = (prefix + layer.route.path).replace(/:(\w+)/g, "{$1}").replace(/(.)\/$/, "$1");
      const limited = layer.route.stack.some((l) => typeof l.handle.resetKey === "function");
      return Object.keys(layer.route.methods).map((m) => ({ key: `${m.toUpperCase()} ${path}`, limited }));
    }
    if (!layer.handle.stack) return [];
    if (layer.regexp.fast_slash) return routesOf(layer.handle.stack, prefix);
    const mount = layer.regexp.source.match(/^\^((?:\\\/[\w-]+)+)\\\/\?\(\?=\\\/\|\$\)$/);
    assert.ok(mount, `Alamat router tidak terbaca: ${layer.regexp}`);
    return routesOf(layer.handle.stack, prefix + mount[1].replaceAll("\\/", "/"));
  });
}
const routes = routesOf(app._router.stack).filter((r) => !/ \/api\/docs(\/|$)/.test(r.key));

let server, base;
before(async () => {
  await new Promise((ok) => (server = app.listen(0, ok)));
  base = `http://localhost:${server.address().port}`;
});
after(async () => {
  server.close();
  await prisma.$disconnect();
});

test("Spesifikasi OpenAPI valid", async () => {
  await SwaggerParser.validate(structuredClone(openapi));
});

test("Semua endpoint terdokumentasi, dan tidak ada dokumentasi untuk endpoint yang sudah dihapus", () => {
  const actual = new Set(routes.map((r) => r.key));
  const documented = new Set(operations.map((o) => o.key));
  assert.ok(actual.size > 90, `hanya ${actual.size} endpoint terbaca`);
  assert.deepEqual([...actual].filter((k) => !documented.has(k)), [], "belum didokumentasikan");
  assert.deepEqual([...documented].filter((k) => !actual.has(k)), [], "tidak ada di kode");
});

test("Batas request per IP terdokumentasi", () => {
  for (const { key, limited } of routes) {
    const { op } = operations.find((o) => o.key === key);
    assert.equal(Boolean(op.responses[429]?.headers), limited, key);
  }
});

test("Setiap endpoint punya ringkasan, contoh, dan parameter alamat yang lengkap", () => {
  for (const { key, path, op } of operations) {
    assert.ok(op.summary && op.tags.length === 1, key);
    const inPath = (op.parameters ?? []).filter((p) => p.in === "path").map((p) => p.name);
    assert.deepEqual(inPath, [...path.matchAll(/\{(\w+)\}/g)].map((m) => m[1]), key);
    assert.ok(Object.keys(op.responses).some((s) => s < 300) && op.responses[500], key);
    const contents = [["request", op.requestBody], ...Object.entries(op.responses)];
    for (const [name, part] of contents) {
      const json = part?.content?.["application/json"];
      if (!json) continue;
      assert.ok(Object.keys(json.examples).length, `${key} ${name}: tanpa contoh`);
      for (const [label, { value }] of Object.entries(json.examples)) assertMatches(json.schema, value, `Contoh ${key} ${name} "${label}"`);
    }
  }
});

test("Kebutuhan login di dokumentasi sama dengan di kode", async () => {
  for (const { key, method, path, op } of operations) {
    const url = base + path.replace("{code}", "DNM-20261229-9F2C41AB").replace(/\{\w+\}/g, "1");
    const status = (await fetch(url, { method: method.toUpperCase() })).status;
    assert.equal(status === 401, op.security.length > 0, `${key}: tanpa token dijawab ${status}`);
  }
});

test("Daftar mode di dokumentasi sama dengan di histories.js", () => {
  const source = readFileSync(new URL("../src/routes/histories.js", import.meta.url), "utf8").match(/const MODES = \[([^\]]+)\]/)[1];
  const mode = openapi.paths["/api/histories"].get.parameters.find((p) => p.name === "mode");
  assert.deepEqual([...mode.schema.enum].sort(), [...source.matchAll(/"(\w+)"/g)].map((m) => m[1]).sort());
});

test("Isi .env tidak bocor ke dokumentasi", () => {
  const text = JSON.stringify(openapi);
  // Hanya nama variabelnya yang ditampilkan, bukan isinya.
  assert.deepEqual(secrets.filter(([, v]) => text.includes(v)).map(([k]) => k), []);
  assert.doesNotMatch(text, /(SB-)?Mid-(server|client)-(?!CONTOH)\w|sk-[\w-]{20,}|mysql:\/\//);
});

test("Swagger UI terbuka di /api/docs", async () => {
  const page = await fetch(`${base}/api/docs`);
  assert.equal(page.status, 200);
  assert.doesNotMatch(page.headers.get("content-security-policy"), /upgrade-insecure-requests/);
  const html = await page.text();
  const files = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(files.length, 4);
  for (const file of files) assert.equal((await fetch(base + file)).status, 200, file);
  assert.deepEqual(await (await fetch(`${base}/api/docs/openapi.json`)).json(), JSON.parse(JSON.stringify(openapi)));
});

test("Swagger UI ditutup di production", () => {
  // Proses terpisah, karena NODE_ENV dibaca sekali saat config.js dimuat.
  const script = `
    const { createApp } = await import(${JSON.stringify(new URL("../src/app.js", import.meta.url).href)});
    const server = createApp().listen(0, async () => {
      const get = async (path) => (await fetch("http://localhost:" + server.address().port + path)).status;
      console.log(JSON.stringify([await get("/api/health"), await get("/api/docs"), await get("/api/docs/openapi.json")]));
      process.exit();
    });`;
  const out = execFileSync(process.execPath, ["--input-type=module", "-e", script], { env: { ...process.env, NODE_ENV: "production" }, encoding: "utf8" });
  assert.deepEqual(JSON.parse(out), [200, 404, 404]);
});

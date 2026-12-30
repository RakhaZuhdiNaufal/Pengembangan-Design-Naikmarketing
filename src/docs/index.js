// Dokumentasi API: Swagger UI di /api/docs, spesifikasi OpenAPI di /api/docs/openapi.json.
// Endpoint baru wajib ditambahkan di v1.js, legacy.js, atau admin.js; test/docs.test.js gagal kalau terlewat.
import path from "node:path";
import { Router } from "express";
import helmet from "helmet";
import swaggerUi from "swagger-ui-dist";
import { adminPaths } from "./admin.js";
import { legacyPaths } from "./legacy.js";
import { schemas } from "./schemas.js";
import { v1Paths } from "./v1.js";

const description = `
Backend Design Naikmarketing. Ada dua API dengan login yang terpisah:

| | \`/api/v1\` | \`/api\` (lama) |
|---|---|---|
| Dipakai | frontend pengguna | panel admin, frontend lama |
| Login | \`POST /api/v1/auth/login\` | \`POST /api/login\` |
| Masa token | 15 menit, diperpanjang lewat \`/api/v1/auth/refresh\` | \`TOKEN_TTL_DAYS\` (bawaan 30 hari) |
| Sukses | \`{ success: true, data, meta? }\` | langsung datanya |
| Gagal | \`{ success: false, error: { code, message, details? } }\` | \`{ message, code?, errors? }\` |

### Cara mencoba
1. Jalankan endpoint login lewat **Try it out**, lalu salin \`access_token\`.
2. Klik **Authorize** dan tempel di \`tokenV1\` (dari \`/api/v1\`) atau \`tokenLama\` (dari \`/api\`), tanpa kata "Bearer".
3. Endpoint admin memakai \`tokenLama\` dari akun ber-role \`admin\`. Token dari \`/api/login\` tidak berlaku di \`/api/v1\`.

**Try it out** menjalankan permintaan sungguhan di server ini: data bisa berubah, email terkirim, dan kuota terpakai.

### Ketentuan umum
- Body wajib JSON (\`Content-Type: application/json\`), kecuali unggah foto (\`multipart/form-data\`). Batasnya 2 MB kecuali disebut lain. Body yang rusak, bukan JSON, atau terlalu besar dijawab 400, 415, atau 413 di semua endpoint, juga yang tidak membutuhkan body.
- Uang dalam rupiah tanpa desimal. Waktu dalam ISO 8601 UTC.
- Alamat yang tidak ada dijawab 404 \`Endpoint tidak ditemukan.\`; di \`/api/v1\` tanpa login jawabannya 401.
- Contoh di halaman ini data karangan.
`.trim();

const bearer = (text) => ({ type: "http", scheme: "bearer", description: text });

export const openapi = {
  openapi: "3.1.0",
  info: { title: "Design Naikmarketing API", version: "1.0.0", description },
  servers: [{ url: "/", description: "Server ini" }],
  tags: [...new Set([v1Paths, legacyPaths, adminPaths].flatMap((p) => Object.values(p).flatMap((ops) => Object.values(ops).flatMap((o) => o.tags))))].map((name) => ({ name })),
  paths: { ...v1Paths, ...legacyPaths, ...adminPaths },
  components: {
    schemas,
    securitySchemes: {
      tokenV1: bearer("`access_token` dari `POST /api/v1/auth/login`."),
      tokenLama: bearer("`access_token` dari `POST /api/login`. Untuk endpoint admin, pakai akun admin."),
      refreshCookie: { type: "apiKey", in: "cookie", name: "dnm_refresh", description: "Cookie httpOnly dari login. Dikirim otomatis oleh browser, tidak perlu diisi." },
    },
  },
};

const page = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Design Naikmarketing API</title>
  <link rel="icon" href="/api/docs/favicon-32x32.png">
  <link rel="stylesheet" href="/api/docs/swagger-ui.css">
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="/api/docs/swagger-ui-bundle.js"></script>
  <script src="/api/docs/init.js"></script>
</body>
</html>`;
const init = `SwaggerUIBundle({ url: "/api/docs/openapi.json", dom_id: "#swagger-ui", deepLinking: true, docExpansion: "none", filter: true, defaultModelsExpandDepth: 0 });`;

const r = Router();
// Sama dengan CSP bawaan, tanpa paksaan https supaya halaman bisa dibuka lewat http://<IP-komputer> di jaringan lokal.
r.use(helmet.contentSecurityPolicy({ directives: { upgradeInsecureRequests: null } }));
r.get("/", (_req, res) => res.type("html").send(page));
r.get("/init.js", (_req, res) => res.type("js").send(init));
r.get("/openapi.json", (_req, res) => res.json(openapi));
for (const file of ["swagger-ui.css", "swagger-ui-bundle.js", "favicon-32x32.png"]) {
  r.get(`/${file}`, (_req, res) => res.sendFile(path.join(swaggerUi.getAbsoluteFSPath(), file)));
}

export default r;

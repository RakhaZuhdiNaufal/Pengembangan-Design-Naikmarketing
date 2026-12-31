// Pembantu untuk menulis dokumentasi OpenAPI 3.1 dengan ringkas. Dipakai v1.js, legacy.js, dan admin.js.
export const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
export const str = (description, extra = {}) => ({ type: "string", ...(description ? { description } : {}), ...extra });
export const int = (description, extra = {}) => ({ type: "integer", ...(description ? { description } : {}), ...extra });
export const bool = (description) => ({ type: "boolean", ...(description ? { description } : {}) });
export const date = (description) => str(description, { format: "date-time" });
export const oneOf = (values, description) => str(description, { enum: values });
export const list = (items, extra = {}) => ({ type: "array", items, ...extra });
export const constant = (value) => ({ type: typeof value, const: value });
// Semua properti wajib ada, kecuali yang disebut di `optional`.
export const obj = (properties, optional = [], extra = {}) => ({
  type: "object",
  properties,
  required: Object.keys(properties).filter((k) => !optional.includes(k)),
  ...extra,
});
export const nullable = (schema) =>
  schema.$ref
    ? { anyOf: [schema, { type: "null" }] }
    : { ...schema, type: [schema.type, "null"], ...(schema.enum ? { enum: [...schema.enum, null] } : {}) };

export const query = (name, schema, description, required = false) => ({ name, in: "query", required, schema, description });
export const pathParam = (name, schema, description, example) => ({ name, in: "path", required: true, schema, description, example });
export const messagePaging = [
  query("limit", int(null, { minimum: 1, maximum: 200, default: 200 }), "Jumlah pesan."),
  query("before", int(null, { minimum: 1 }), "Hanya pesan dengan ID di bawah ini, untuk memuat yang lebih lama."),
];
export const idPath = (what) => pathParam("id", int(null, { minimum: 1 }), `ID ${what}.`, 12);
export const ORDER_CODE = "^DNM-\\d{8}-[A-F0-9]{8}$";
export const codePath = pathParam("code", str(null, { pattern: ORDER_CODE }), "Kode order.", "DNM-20261229-9F2C41AB");

const json = (schema, examples) => ({ "application/json": { schema, examples } });
const named = (example, single) => (single ? { contoh: { value: example } } : Object.fromEntries(Object.entries(example).map(([k, value]) => [k, { value }])));

// Body JSON. `examples` = { "nama contoh": isi }.
export const body = (schema, examples, required = true) => ({ required, content: json(schema, named(examples)) });

const STATUS = {
  400: "Input tidak valid", 401: "Belum login atau sesi habis", 402: "Perlu pembayaran atau kuota tidak cukup", 403: "Akses ditolak",
  404: "Tidak ditemukan", 409: "Bentrok dengan data yang ada", 413: "Data terlalu besar", 415: "Body bukan JSON",
  429: "Terlalu banyak permintaan", 500: "Kesalahan server", 502: "Layanan luar gagal", 503: "Layanan belum siap",
};
const V1_CODES = {
  400: "VALIDATION_ERROR", 401: "UNAUTHENTICATED", 403: "FORBIDDEN", 404: "NOT_FOUND", 409: "CONFLICT", 413: "PAYLOAD_TOO_LARGE",
  415: "VALIDATION_ERROR", 429: "RATE_LIMITED", 500: "SERVER_ERROR", 502: "UPSTREAM_ERROR", 503: "SERVICE_UNAVAILABLE",
};
const SMTP_TEXT = "Email gagal dikirim karena ada masalah di layanan email. Silakan hubungi administrator.";
// Semua kegagalan kirim email (src/lib/mailer.js).
export const SMTP_ERRORS = [
  [502, SMTP_TEXT, "SMTP_AUTH_FAILED"],
  [502, SMTP_TEXT, "SMTP_SSL_ERROR"],
  [502, SMTP_TEXT, "SMTP_HOST_NOT_FOUND"],
  [502, "Server email tidak merespons. Silakan coba lagi beberapa saat.", "SMTP_TIMEOUT"],
  [502, "Email gagal dikirim. Silakan coba lagi beberapa saat.", "SMTP_CONNECTION_FAILED"],
  [502, "Alamat email tujuan ditolak. Periksa lagi penulisan emailnya.", "SMTP_RECIPIENT_REJECTED"],
  [502, "Email gagal dikirim. Silakan coba lagi beberapa saat.", "SMTP_SEND_FAILED"],
  [503, "Konfigurasi SMTP belum tersedia. Silakan hubungi administrator.", "SMTP_NOT_CONFIGURED"],
];
export const SMTP_CODES = SMTP_ERRORS.map((e) => e[2]);
export const MIDTRANS_ERRORS = [
  [502, "Gagal membuat transaksi pembayaran. Coba lagi."],
  [503, "Pembayaran belum dikonfigurasi (MIDTRANS_SERVER_KEY kosong)."],
];

function errorBody(isV1, [status, message, code, extra = {}]) {
  if (!isV1) return { message, ...(code ? { code } : {}), ...extra };
  const details = extra.details ?? extra.errors;
  return { success: false, error: { code: code ?? V1_CODES[status], message, ...(details ? { details } : {}) } };
}

/**
 * Pembuat operasi untuk satu versi API. Error yang berlaku umum ditambahkan otomatis:
 * login (401, 403), body (400, 413, 415), limit per IP (429), dan server (500, 503).
 *
 * auth    "user" | "admin" | undefined (publik)
 * invalid [field, pesan] contoh validasi yang gagal, untuk endpoint dengan parameter atau body
 * limit   [jumlah, menit] batas request per IP
 * errors  [status, pesan, code?, tambahan?] khusus endpoint ini
 * ok      { status: [keterangan, schema, contoh] }
 */
export const operations = (version, tokenScheme) => {
  const isV1 = version === "v1";
  return ({ tag, summary, description = "", auth, security, params, requestBody, invalid, limit, errors = [], ok, headers, raw }) => {
    const all = [];
    if (invalid) {
      const [field, message] = invalid;
      all.push([400, message, undefined, { errors: [{ field, message }] }]);
    }
    if (auth) all.push([401, "Sesi tidak valid. Silakan login lagi."], [403, "Akun kamu dinonaktifkan. Hubungi admin."]);
    if (auth === "admin") all.push([403, "Khusus admin."]);
    if (requestBody?.content["application/json"]) {
      all.push([400, "Body JSON tidak valid (cek tanda kutip/koma)."], [413, "Data terlalu besar."],
        [415, "Body harus berformat JSON (Content-Type: application/json)."]);
    }
    all.push(...errors);
    if (limit) all.push([429, "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi."]);
    all.push([500, "Terjadi kesalahan di server."], [503, "Database tidak bisa dihubungi. Coba lagi nanti."]);

    const responses = {};
    for (const [status, [text, schema, example]] of Object.entries(ok)) {
      responses[status] = { description: text, ...(headers ? { headers } : {}), content: json(schema, named(example, true)) };
    }
    if (raw) responses[200] = raw;
    for (const e of all) {
      const res = (responses[e[0]] ??= { description: STATUS[e[0]], content: json(ref(isV1 ? "ErrorV1" : "Error"), {}) });
      const examples = res.content["application/json"].examples;
      const value = errorBody(isV1, e);
      const name = e[2] ?? (isV1 ? value.error.code : `HTTP_${e[0]}`);
      const taken = Object.keys(examples).filter((k) => k.replace(/ \(\d+\)$/, "") === name).length;
      examples[taken ? `${name} (${taken + 1})` : name] = { summary: e[1], value };
    }
    if (limit) {
      responses[429].headers = { "Retry-After": { description: "Detik sampai boleh mencoba lagi (dikirim untuk batas per IP).", schema: int() } };
      description += `\n\nBatas: ${limit[0]} request per ${limit[1] ?? 1} menit per IP.`;
    }
    return {
      tags: [tag],
      summary,
      ...(description.trim() ? { description: description.trim() } : {}),
      security: security ?? (auth ? [{ [tokenScheme]: [] }] : []),
      ...(params ? { parameters: params } : {}),
      ...(requestBody ? { requestBody } : {}),
      responses,
    };
  };
};

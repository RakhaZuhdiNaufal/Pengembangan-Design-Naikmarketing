import { z } from "zod";

const CODES = {
  400: "VALIDATION_ERROR", 401: "UNAUTHENTICATED", 403: "FORBIDDEN", 404: "NOT_FOUND", 409: "CONFLICT",
  413: "PAYLOAD_TOO_LARGE", 415: "VALIDATION_ERROR", 429: "RATE_LIMITED", 501: "NOT_IMPLEMENTED",
  502: "UPSTREAM_ERROR", 503: "SERVICE_UNAVAILABLE",
};

// Semua respons JSON di /api/v1 dibungkus di satu tempat, termasuk error dari middleware bersama:
// { success: true, data, meta? } atau { success: false, error: { code, message, details? } }
export function envelope(_req, res, next) {
  const json = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode < 400) return json({ success: true, ...body });
    const { message, code, details, errors } = body;
    return json({ success: false, error: { code: code ?? CODES[res.statusCode] ?? "SERVER_ERROR", message, details: details ?? errors } });
  };
  next();
}

export const paging = z.object({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// Daftar per halaman, terbaru dulu. `extra` ditambahkan ke meta.
export async function listPage(res, { page, limit }, model, args, serialize, extra = {}) {
  const [total, rows] = await Promise.all([
    model.count({ where: args.where }),
    model.findMany({ orderBy: [{ createdAt: "desc" }, { id: "desc" }], ...args, skip: (page - 1) * limit, take: limit }),
  ]);
  res.json({ data: rows.map(serialize), meta: { page, limit, total, total_pages: Math.ceil(total / limit), ...extra } });
}

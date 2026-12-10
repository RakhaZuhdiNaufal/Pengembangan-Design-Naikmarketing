// Error dengan status HTTP. Pesan selalu dikirim sebagai { message } (format yang dibaca frontend).
export class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

export const badRequest = (m, extra) => new HttpError(400, m, extra);
export const unauthorized = (m = "Sesi tidak valid. Silakan login lagi.") => new HttpError(401, m);
export const forbidden = (m = "Akses ditolak.") => new HttpError(403, m);
export const notFound = (m = "Data tidak ditemukan.") => new HttpError(404, m);

// Bungkus handler async supaya error diteruskan ke error handler Express 4.
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

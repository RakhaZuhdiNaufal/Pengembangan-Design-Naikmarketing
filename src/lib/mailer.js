import nodemailer from "nodemailer";
import { config, isProd } from "../config.js";
import { HttpError } from "./errors.js";

// Tanpa SMTP (development) email hanya ditulis ke console.
export const mailEnabled = Boolean(config.mail.host);
const transport = mailEnabled
  ? nodemailer.createTransport({
      host: config.mail.host,
      port: config.mail.port,
      secure: config.mail.secure,
      auth: config.mail.user ? { user: config.mail.user, pass: config.mail.pass } : undefined,
      // Pendaftaran menunggu email OTP terkirim, jadi jangan sampai menggantung lama.
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    })
  : null;

const RETRY = "Email gagal dikirim. Silakan coba lagi beberapa saat.";
const CALL_ADMIN = "Email gagal dikirim karena ada masalah di layanan email. Silakan hubungi administrator.";
const SENT = { success: true, error: null, message: "Email berhasil dikirim." };
const NOT_CONFIGURED = {
  success: false,
  error: "SMTP_NOT_CONFIGURED",
  message: "Konfigurasi SMTP belum tersedia. Silakan hubungi administrator.",
};

// [cocok?, kode untuk API, pesan untuk user, petunjuk untuk log server]. Yang pertama cocok dipakai.
const FAILURES = [
  [(e) => e.rejected?.length, "SMTP_RECIPIENT_REJECTED", "Alamat email tujuan ditolak. Periksa lagi penulisan emailnya.", "Alamat tujuan ditolak server email."],
  [/EAUTH/, "SMTP_AUTH_FAILED", CALL_ADMIN, "SMTP_USER atau SMTP_PASS ditolak server email."],
  [/ETLS|SSL|TLS|certificate|altnames/i, "SMTP_SSL_ERROR", CALL_ADMIN,
    "Masalah SSL/TLS. Port 465 memakai SMTP_SECURE=true, port 587 memakai SMTP_SECURE=false. SMTP_HOST harus sama dengan nama di sertifikatnya."],
  [/ENOTFOUND|EDNS/, "SMTP_HOST_NOT_FOUND", CALL_ADMIN, "SMTP_HOST tidak ditemukan."],
  [/ETIMEDOUT|timeout|Greeting never received/i, "SMTP_TIMEOUT", "Server email tidak merespons. Silakan coba lagi beberapa saat.",
    "Server SMTP tidak merespons. Cek SMTP_HOST, SMTP_PORT, SMTP_SECURE, dan firewall."],
  [/ECONNREFUSED|ECONNECTION|ESOCKET/, "SMTP_CONNECTION_FAILED", RETRY, "Koneksi ke server SMTP gagal. Cek SMTP_HOST dan SMTP_PORT."],
  [() => true, "SMTP_SEND_FAILED", RETRY, "Cek pengaturan SMTP_* di .env."],
];

// Pesan asli dari server SMTP hanya masuk log, tidak dikirim ke user.
function failure(label, e) {
  const text = `${e.code} ${e.message}`;
  const [, error, message, hint] = FAILURES.find(([match]) => (match instanceof RegExp ? match.test(text) : match(e)));
  console.error(`[mail] ${label} (${error}): ${e.message} -> ${hint}`);
  return { success: false, error, message };
}

// Mencoba koneksi, SSL, dan login SMTP tanpa mengirim email. Dipakai saat server start dan sebelum reset password.
export async function checkMail() {
  if (!transport) return NOT_CONFIGURED;
  try {
    await transport.verify();
    return SENT;
  } catch (e) {
    return failure("SMTP belum bisa dipakai", e);
  }
}

// Mengembalikan { success, error, message }. success hanya true kalau server SMTP menerima emailnya.
// Tidak pernah melempar error.
export async function sendMail({ to, subject, text }) {
  if (!transport) {
    // Isi email memuat kode OTP, jadi hanya ditulis ke log saat development.
    if (!isProd) console.log(`[mail:dev] ke=${to} | ${subject}\n${text}\n`);
    return NOT_CONFIGURED;
  }
  try {
    await transport.sendMail({ from: config.mail.from, to, subject, text });
    return SENT;
  } catch (e) {
    return failure("gagal kirim", e);
  }
}

// Hasil kirim yang gagal menjadi respons error API.
export const mailError = ({ error, message }) => new HttpError(error === NOT_CONFIGURED.error ? 503 : 502, message, { code: error });

const rupiah = (n) => "Rp" + Number(n).toLocaleString("id-ID");

export const mails = {
  verifyEmail: (user, code, minutes) =>
    sendMail({
      to: user.email,
      subject: "Kode verifikasi Design Naikmarketing",
      text:
        `Halo ${user.name},\n\nKode verifikasi email kamu: ${code}\n\nBerlaku ${minutes} menit. Jangan berikan kode ini kepada siapa pun.\n` +
        `Abaikan email ini kalau kamu tidak mendaftar.`,
    }),
  welcome: (user) =>
    sendMail({
      to: user.email,
      subject: "Email kamu sudah terverifikasi",
      text: `Halo ${user.name},\n\nEmail kamu sudah terverifikasi. Selesaikan pembayaran untuk membuka studio:\n${config.frontendUrl}/checkout\n`,
    }),
  paid: (user, order, product) =>
    sendMail({
      to: user.email,
      subject: `Pembayaran berhasil - ${order.orderCode}`,
      text:
        `Halo ${user.name},\n\nPembayaran ${product.name} sebesar ${rupiah(order.total)} sudah kami terima.\n` +
        `Kode order: ${order.orderCode}\nAkses studio: ${config.frontendUrl}/app\n\nTerima kasih!`,
    }),
  resetPassword: (user, link) =>
    sendMail({
      to: user.email,
      subject: "Reset password Design Naikmarketing",
      text: `Halo ${user.name},\n\nKlik link berikut untuk membuat password baru (berlaku 60 menit):\n${link}\n\nAbaikan email ini kalau kamu tidak memintanya.`,
    }),
};

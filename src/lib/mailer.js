import nodemailer from "nodemailer";
import { config } from "../config.js";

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

// Petunjuk untuk log server; user hanya melihat pesan umum.
function mailHint(e) {
  const text = `${e.code} ${e.message}`;
  if (/EAUTH/.test(text)) return "SMTP_USER atau SMTP_PASS ditolak server email.";
  if (/ETLS|SSL|TLS|certificate|altnames/i.test(text))
    return "Masalah SSL/TLS. Port 465 memakai SMTP_SECURE=true, port 587 memakai SMTP_SECURE=false. SMTP_HOST harus sama dengan nama di sertifikatnya.";
  if (/ENOTFOUND|EDNS/.test(text)) return "SMTP_HOST tidak ditemukan.";
  if (/ETIMEDOUT|timeout|Greeting never received/i.test(text)) return "Server SMTP tidak merespons. Cek SMTP_HOST, SMTP_PORT, SMTP_SECURE, dan firewall.";
  if (/ECONNREFUSED|ECONNECTION|ESOCKET/.test(text)) return "Koneksi ke server SMTP gagal. Cek SMTP_HOST dan SMTP_PORT.";
  return "Cek pengaturan SMTP_* di .env.";
}
const logFailure = (label, e) => console.error(`[mail] ${label}: ${e.message} -> ${mailHint(e)}`);

// Mencoba koneksi, SSL, dan login SMTP tanpa mengirim email. Dipakai saat server start dan sebelum reset password.
export async function checkMail() {
  if (!transport) return false;
  try {
    await transport.verify();
    return true;
  } catch (e) {
    logFailure("SMTP belum bisa dipakai", e);
    return false;
  }
}

// true hanya kalau server SMTP menerima emailnya. Tidak pernah melempar error.
export async function sendMail({ to, subject, text }) {
  if (!transport) {
    console.log(`[mail:dev] ke=${to} | ${subject}\n${text}\n`);
    return false;
  }
  try {
    await transport.sendMail({ from: config.mail.from, to, subject, text });
    return true;
  } catch (e) {
    logFailure("gagal kirim", e);
    return false;
  }
}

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

import nodemailer from "nodemailer";
import { config } from "../config.js";

// Tanpa SMTP (development) email hanya ditulis ke console.
const transport = config.mail.host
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

// Mengembalikan true kalau terkirim, false kalau gagal (tidak pernah melempar error).
export async function sendMail({ to, subject, text }) {
  if (!transport) {
    console.log(`[mail:dev] ke=${to} | ${subject}\n${text}\n`);
    return true;
  }
  try {
    await transport.sendMail({ from: config.mail.from, to, subject, text });
    return true;
  } catch (e) {
    console.error("[mail] gagal kirim:", e.message);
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

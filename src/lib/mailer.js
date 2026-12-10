import nodemailer from "nodemailer";
import { config } from "../config.js";

// Tanpa SMTP (development) email hanya ditulis ke console.
const transport = config.mail.host
  ? nodemailer.createTransport({
      host: config.mail.host,
      port: config.mail.port,
      secure: config.mail.secure,
      auth: config.mail.user ? { user: config.mail.user, pass: config.mail.pass } : undefined,
    })
  : null;

export async function sendMail({ to, subject, text }) {
  if (!transport) {
    console.log(`[mail:dev] ke=${to} | ${subject}\n${text}\n`);
    return;
  }
  try {
    await transport.sendMail({ from: config.mail.from, to, subject, text });
  } catch (e) {
    console.error("[mail] gagal kirim:", e.message);
  }
}

const rupiah = (n) => "Rp" + Number(n).toLocaleString("id-ID");

export const mails = {
  welcome: (user) =>
    sendMail({
      to: user.email,
      subject: "Akun Design Naikmarketing kamu sudah dibuat",
      text: `Halo ${user.name},\n\nAkun kamu sudah terdaftar. Selesaikan pembayaran untuk membuka studio:\n${config.frontendUrl}/checkout\n`,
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

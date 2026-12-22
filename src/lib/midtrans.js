// Integrasi Midtrans Snap tanpa SDK (pakai fetch bawaan Node).
// Dokumentasi: https://docs.midtrans.com/reference/snap-api
import { config } from "../config.js";
import { sha512, safeEqual } from "./crypto.js";
import { HttpError } from "./errors.js";

const mt = config.midtrans;
const SNAP_BASE = mt.isProduction ? "https://app.midtrans.com" : "https://app.sandbox.midtrans.com";
const API_BASE = mt.isProduction ? "https://api.midtrans.com" : "https://api.sandbox.midtrans.com";

export const snapJsUrl = `${SNAP_BASE}/snap/snap.js`;

function authHeader() {
  if (!mt.serverKey) throw new HttpError(503, "Pembayaran belum dikonfigurasi (MIDTRANS_SERVER_KEY kosong).");
  return "Basic " + Buffer.from(mt.serverKey + ":").toString("base64");
}

async function call(url, init = {}) {
  const res = await fetch(url, {
    ...init,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: authHeader(),
      ...(init.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

// Membuat transaksi Snap → { token, redirect_url }
export async function createSnapTransaction(payload) {
  const r = await call(`${SNAP_BASE}/snap/v1/transactions`, { method: "POST", body: JSON.stringify(payload) });
  if (!r.ok || !r.data.token) {
    console.error("[midtrans] snap gagal", r.status, r.data);
    throw new HttpError(502, "Gagal membuat transaksi pembayaran. Coba lagi.");
  }
  return r.data;
}

// Cek status transaksi langsung ke Midtrans (sumber kebenaran).
export async function getTransactionStatus(orderId) {
  const r = await call(`${API_BASE}/v2/${encodeURIComponent(orderId)}/status`);
  return r.data;
}

export async function cancelTransaction(orderId) {
  const r = await call(`${API_BASE}/v2/${encodeURIComponent(orderId)}/cancel`, { method: "POST" });
  return r.data;
}

// signature_key = SHA512(order_id + status_code + gross_amount + ServerKey)
export function verifySignature(n) {
  if (!n || !n.signature_key || !mt.serverKey) return false;
  const expected = sha512(`${n.order_id}${n.status_code}${n.gross_amount}${mt.serverKey}`);
  return safeEqual(expected, n.signature_key);
}

// Memetakan status Midtrans ke status order kita.
export function mapStatus(transactionStatus, fraudStatus) {
  switch (transactionStatus) {
    case "capture":
      return fraudStatus === "accept" || !fraudStatus ? "paid" : "pending";
    case "settlement":
      return "paid";
    case "pending":
      return "pending";
    case "expire":
      return "expired";
    case "deny":
    case "cancel":
    case "failure":
      return "failed";
    case "refund":
    case "partial_refund":
      return "refunded";
    default:
      return null;
  }
}

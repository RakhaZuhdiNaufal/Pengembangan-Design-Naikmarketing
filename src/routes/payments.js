import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { ah, HttpError, notFound } from "../lib/errors.js";
import { parse, s } from "../lib/validate.js";
import { limiter } from "../middleware/rateLimit.js";
import { requireAuth, requireVerified } from "../middleware/auth.js";
import { createSnapTransaction, getTransactionStatus, verifySignature } from "../lib/midtrans.js";
import { newOrderCode, priceFor, fulfillOrder, applyMidtransStatus, findOwnOrder } from "../services/orders.js";
import { applyPlanOrderStatus } from "../services/planOrders.js";
import { publicOrder } from "../lib/serialize.js";
import { config } from "../config.js";

const r = Router();

const MIN_PAYMENT = 1000; // nominal minimum transaksi yang kita izinkan
const checkoutSchema = z.object({
  product_code: s.code,
  voucher_code: s.code.optional(),
});
const voucherCheckSchema = checkoutSchema.extend({ voucher_code: s.code });
const orderParam = z.object({ code: s.orderCode });

// Field minimal yang wajib ada di notifikasi Midtrans
const notificationSchema = z
  .object({
    order_id: z.string().trim().min(1).max(50),
    transaction_status: z.string().max(30).optional(),
    status_code: z.string().max(5).optional(),
    gross_amount: z.string().max(30).optional(),
    signature_key: z.string().max(200).optional(),
    fraud_status: z.string().max(30).optional(),
  })
  .passthrough();

// Daftar paket (publik, untuk halaman harga & checkout)
r.get(
  "/products",
  ah(async (_req, res) => {
    const products = await prisma.product.findMany({ where: { isActive: true }, orderBy: { price: "asc" } });
    res.json({
      data: products.map((p) => ({ code: p.code, name: p.name, description: p.description, price: p.price, strike_price: p.strikePrice })),
    });
  }),
);

// Cek voucher sebelum bayar (opsional, untuk menampilkan harga akhir)
r.post(
  "/vouchers/check",
  requireAuth,
  limiter(20, 15), // cegah menebak-nebak kode voucher
  ah(async (req, res) => {
    const body = parse(voucherCheckSchema, req.body);
    const product = await prisma.product.findFirst({ where: { code: body.product_code, isActive: true } });
    if (!product) throw notFound("Paket tidak ditemukan.");
    const p = await priceFor(product, body.voucher_code);
    res.json({ subtotal: p.subtotal, discount: p.discount, total: p.total });
  }),
);

// Membuat order + token Snap. Frontend lalu memanggil window.snap.pay(snap_token).
r.post(
  "/checkout",
  requireAuth,
  requireVerified,
  limiter(10),
  ah(async (req, res) => {
    const body = parse(checkoutSchema, req.body);
    const user = req.user;
    const product = await prisma.product.findFirst({ where: { code: body.product_code, isActive: true } });
    if (!product) throw notFound("Paket tidak ditemukan.");

    if (user.status === "active" && product.code === "regular") {
      throw new HttpError(409, "Akun kamu sudah aktif, tidak perlu bayar lagi.", { code: "ALREADY_ACTIVE" });
    }

    const price = await priceFor(product, body.voucher_code);
    if (price.total > 0 && price.total < MIN_PAYMENT) {
      throw new HttpError(400, `Total pembayaran minimal Rp${MIN_PAYMENT.toLocaleString("id-ID")}.`);
    }

    // Pakai ulang order pending yang sama (mis. user menutup popup lalu klik bayar lagi).
    const existing = await prisma.order.findFirst({
      where: {
        userId: user.id,
        productId: product.id,
        status: "pending",
        total: price.total,
        voucherId: price.voucher?.id ?? null,
        snapToken: { not: null },
        createdAt: { gt: new Date(Date.now() - 20 * 60 * 60 * 1000) },
      },
      orderBy: { createdAt: "desc" },
      include: { product: true },
    });
    if (existing) return res.json({ ...publicOrder(existing), client_key: config.midtrans.clientKey, reused: true });

    const affiliateId = user.referredById ?? null;
    const order = await prisma.order.create({
      data: {
        orderCode: newOrderCode(),
        userId: user.id,
        productId: product.id,
        voucherId: price.voucher?.id ?? null,
        affiliateId,
        subtotal: price.subtotal,
        discount: price.discount,
        total: price.total,
      },
      include: { product: true },
    });

    // Voucher 100%: tidak perlu ke Midtrans.
    if (order.total === 0) {
      await fulfillOrder(order.id, { paymentType: "voucher" });
      const paid = await prisma.order.findUnique({ where: { id: order.id }, include: { product: true } });
      return res.status(201).json(publicOrder(paid));
    }

    try {
      const snap = await createSnapTransaction({
        transaction_details: { order_id: order.orderCode, gross_amount: order.total },
        item_details: [
          { id: product.code, price: order.subtotal, quantity: 1, name: product.name.slice(0, 50) },
          ...(order.discount ? [{ id: "DISKON", price: -order.discount, quantity: 1, name: "Diskon voucher" }] : []),
        ],
        customer_details: { first_name: user.name, email: user.email, phone: user.phone || undefined },
        callbacks: { finish: `${config.frontendUrl}/payment/status?order=${order.orderCode}` },
        expiry: { unit: "hours", duration: 24 },
      });
      const saved = await prisma.order.update({
        where: { id: order.id },
        data: { snapToken: snap.token, snapRedirectUrl: snap.redirect_url },
        include: { product: true },
      });
      res.status(201).json({ ...publicOrder(saved), client_key: config.midtrans.clientKey });
    } catch (e) {
      await prisma.order.update({ where: { id: order.id }, data: { status: "failed" } });
      throw e;
    }
  }),
);

// Webhook Midtrans (Dashboard → Settings → Payment → Notification URL)
r.post(
  "/payments/midtrans/notification",
  limiter(120), // webhook publik: batasi banjir request per IP (Midtrans asli jauh di bawah ini)
  ah(async (req, res) => {
    const parsed = notificationSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: "Notifikasi tidak valid." });
    const n = parsed.data;
    const signatureValid = verifySignature(n);
    const productOrder = await prisma.order.findUnique({ where: { orderCode: n.order_id } });
    // Order plan dari /api/v1 memakai webhook yang sama.
    const order = productOrder ?? (await prisma.planOrder.findUnique({ where: { orderCode: n.order_id } }));

    // Jangan menyimpan notifikasi sampah: butuh signature valid ATAU order yang dikenal.
    // Mencegah penyerang membanjiri tabel paymentNotification dengan payload palsu.
    if (!signatureValid && !order) return res.status(403).json({ message: "Signature tidak valid." });

    await prisma.paymentNotification.create({
      data: {
        orderId: productOrder?.id ?? null,
        orderCode: n.order_id,
        transactionStatus: n.transaction_status ?? null,
        fraudStatus: n.fraud_status ?? null,
        signatureValid,
        payload: n,
      },
    });

    // Notifikasi uji dari dashboard memakai order_id acak: jawab 200 supaya tidak diulang.
    if (!order) {
      return signatureValid
        ? res.json({ message: "Order tidak dikenal, diabaikan." })
        : res.status(403).json({ message: "Signature tidak valid." });
    }

    // Isi notifikasi tidak langsung dipercaya: status diambil ulang dari API Midtrans
    // (request ber-Server Key, jadi pasti asli). Ini juga menangani Server Key berizin terbatas,
    // yang signature notifikasinya tidak dihitung dari key tersebut.
    let data = null;
    try {
      const fresh = await getTransactionStatus(order.orderCode);
      if (fresh && fresh.order_id === order.orderCode && fresh.transaction_status) data = fresh;
    } catch (e) {
      console.warn("[payment] cek status ke Midtrans gagal:", e.message);
    }
    // API status tidak bisa dihubungi: payload hanya dipakai kalau signature-nya valid.
    if (!data && signatureValid) data = n;
    if (!data) return res.status(403).json({ message: "Signature tidak valid." });

    const status = await (productOrder ? applyMidtransStatus : applyPlanOrderStatus)(order, data);
    res.json({ message: "OK", status });
  }),
);

// Riwayat order milik user
r.get(
  "/orders",
  requireAuth,
  ah(async (req, res) => {
    const orders = await prisma.order.findMany({
      where: { userId: req.user.id },
      include: { product: true },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    res.json({ data: orders.map(publicOrder) });
  }),
);

// Status satu order. Kalau masih pending, cek langsung ke Midtrans
// (berguna saat webhook belum bisa masuk, mis. development di localhost).
r.get(
  "/orders/:code",
  requireAuth,
  ah(async (req, res) => {
    const { code } = parse(orderParam, req.params);
    let order = await findOwnOrder(req.user.id, code);
    if (order.status === "pending" && order.snapToken && config.midtrans.serverKey) {
      try {
        const data = await getTransactionStatus(order.orderCode);
        if (data?.transaction_status) {
          await applyMidtransStatus(order, data);
          order = await findOwnOrder(req.user.id, code);
        }
      } catch (e) {
        console.warn("[payment] sinkron status gagal:", e.message);
      }
    }
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    res.json({ ...publicOrder(order), account_status: user.status });
  }),
);

export default r;

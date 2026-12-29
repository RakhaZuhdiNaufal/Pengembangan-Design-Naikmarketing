import PDFDocument from "pdfkit";

const INK = "#111827";
const MUTED = "#6b7280";
const LINE = "#e5e7eb";
const STATUS = { paid: ["LUNAS", "#15803d"], refunded: ["DIKEMBALIKAN", "#b45309"] };
const LEFT = 50;
const RIGHT = 545;

const rupiah = (n) => (n < 0 ? "-Rp" : "Rp") + Math.abs(n).toLocaleString("id-ID");
const tanggal = (d) => d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });

// `inv` = hasil publicInvoice, `brand` = pengaturan brand. Mengembalikan Buffer PDF A4 satu halaman.
export async function invoicePdf(inv, brand) {
  const doc = new PDFDocument({ size: "A4", margin: LEFT, info: { Title: `Invoice ${inv.invoice_number}`, Author: brand.brandName } });
  const text = (value, x, y, { font = "Helvetica", size = 10, color = INK, ...options } = {}) =>
    doc.font(font).fontSize(size).fillColor(color).text(value, x, y, options);
  const right = (value, y, options) => text(value, 300, y, { width: RIGHT - 300, align: "right", ...options });
  const rule = (y) => doc.moveTo(LEFT, y).lineTo(RIGHT, y).lineWidth(1).strokeColor(LINE).stroke();
  const bold = { font: "Helvetica-Bold" };

  text(brand.brandName, LEFT, 50, { ...bold, size: 16, width: 280 });
  text(brand.tagline, LEFT, doc.y + 2, { color: MUTED, width: 280 });
  right("INVOICE", 50, { ...bold, size: 20 });
  right(inv.invoice_number, 76, { color: MUTED });
  const [label, color] = STATUS[inv.status] ?? [inv.status.toUpperCase(), MUTED];
  right(label, 92, { ...bold, size: 11, color });
  rule(120);

  text("Ditagihkan kepada", LEFT, 138, { color: MUTED, size: 9 });
  text(inv.buyer.name, LEFT, 152, { ...bold, width: 250 });
  text(inv.buyer.email, LEFT, doc.y + 2, { width: 250 });
  const facts = [
    ["Tanggal terbit", tanggal(inv.issued_at)],
    ["Tanggal bayar", tanggal(inv.paid_at)],
    ["Nomor order", inv.order_number],
    ...(inv.voucher_code ? [["Voucher", inv.voucher_code]] : []),
    ["Metode bayar", (inv.payment_type ?? "-").replaceAll("_", " ").toUpperCase()],
  ];
  facts.forEach(([key, value], i) => {
    text(key, 320, 138 + i * 16, { color: MUTED, size: 9 });
    right(value, 138 + i * 16, { size: 9 });
  });

  let y = 230;
  doc.rect(LEFT, y, RIGHT - LEFT, 24).fill("#f3f4f6");
  text("Deskripsi", LEFT + 10, y + 8, { ...bold, size: 9 });
  text("Jumlah", 340, y + 8, { ...bold, size: 9, width: 60, align: "right" });
  text("Harga", 410, y + 8, { ...bold, size: 9, width: RIGHT - 420, align: "right" });
  y += 24;
  for (const item of inv.items) {
    text(item.name, LEFT + 10, y + 10, { width: 280 });
    text(String(item.quantity), 340, y + 10, { width: 60, align: "right" });
    text(rupiah(item.price), 410, y + 10, { width: RIGHT - 420, align: "right" });
    y += 32;
    rule(y);
  }
  y += 14;
  for (const [key, value, style] of [
    ["Subtotal", inv.subtotal, {}],
    ...(inv.discount ? [["Diskon", -inv.discount, {}]] : []),
    ["Pajak", inv.tax, {}],
    ["Total", inv.total, { ...bold, size: 13 }],
  ]) {
    text(key, 340, y, style);
    text(rupiah(value), 410, y, { ...style, width: RIGHT - 420, align: "right" });
    y += 20;
  }
  text("Invoice ini diterbitkan otomatis oleh sistem dan sah tanpa tanda tangan.", LEFT, 760, {
    color: MUTED, size: 8, width: RIGHT - LEFT, align: "center",
  });

  doc.end();
  const chunks = [];
  for await (const chunk of doc) chunks.push(chunk);
  return Buffer.concat(chunks);
}

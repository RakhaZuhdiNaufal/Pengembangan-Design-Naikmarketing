import { z } from "zod";
import { badRequest } from "./errors.js";

// ---------------------------------------------------------------------------
// Pesan error validasi dalam bahasa Indonesia (berlaku untuk semua schema zod).
// ---------------------------------------------------------------------------
const LABELS = {
  name: "Nama",
  email: "Email",
  phone: "Nomor HP",
  password: "Password",
  password_confirmation: "Konfirmasi password",
  current_password: "Password lama",
  new_password: "Password baru",
  new_password_confirmation: "Konfirmasi password baru",
  token: "Token",
  otp: "Kode verifikasi",
  ref: "Kode referral",
  product_code: "Paket",
  voucher_code: "Kode voucher",
  mode: "Mode",
  label: "Label",
  primaryColor: "Warna",
  prompt: "Prompt",
  snapshot: "Snapshot",
  page: "Halaman",
  per_page: "Jumlah per halaman",
  status: "Status",
  role: "Role",
  code: "Kode",
  description: "Deskripsi",
  price: "Harga",
  strike_price: "Harga coret",
  is_active: "Status aktif",
  type: "Tipe",
  value: "Nilai",
  quota: "Kuota",
  starts_at: "Tanggal mulai",
  ends_at: "Tanggal berakhir",
  id: "ID",
  q: "Kata kunci",
  plan_slug: "Plan",
  images: "Jumlah gambar",
  tokens: "Jumlah token",
  note: "Catatan",
  body: "Pesan",
  before: "Batas ID",
  last_id: "ID pesan terakhir",
};

const TYPES = { string: "teks", number: "angka", integer: "bilangan bulat", boolean: "true/false", array: "daftar", object: "objek", date: "tanggal" };

function labelOf(path) {
  const key = [...path].reverse().find((p) => typeof p === "string");
  const label = (key && LABELS[key]) || key || "Data";
  const idx = path.find((p) => typeof p === "number");
  return idx !== undefined && path.length > 1 ? `${label} (baris ${idx + 1})` : label;
}

z.setErrorMap((issue, ctx) => {
  const f = labelOf(issue.path);
  switch (issue.code) {
    case "invalid_type":
      if (issue.received === "undefined" || issue.received === "null") return { message: `${f} wajib diisi.` };
      return { message: `${f} harus berupa ${TYPES[issue.expected] || issue.expected}.` };
    case "too_small":
      if (issue.type === "string")
        return { message: issue.minimum === 1 ? `${f} wajib diisi.` : `${f} minimal ${issue.minimum} karakter.` };
      if (issue.type === "array") return { message: `${f} minimal berisi ${issue.minimum} item.` };
      if (issue.type === "date") return { message: `${f} terlalu awal.` };
      return { message: `${f} minimal ${issue.minimum}.` };
    case "too_big":
      if (issue.type === "string") return { message: `${f} maksimal ${issue.maximum} karakter.` };
      if (issue.type === "array") return { message: `${f} maksimal berisi ${issue.maximum} item.` };
      return { message: `${f} maksimal ${issue.maximum}.` };
    case "invalid_string":
      if (issue.validation === "email") return { message: "Format email tidak valid." };
      if (issue.validation === "url") return { message: `${f} harus berupa URL yang valid (http/https).` };
      return { message: `Format ${f.toLowerCase()} tidak valid.` };
    case "invalid_enum_value":
      return { message: `${f} harus salah satu dari: ${issue.options.join(", ")}.` };
    case "invalid_date":
      return { message: `${f} bukan tanggal yang valid.` };
    case "not_integer":
      return { message: `${f} harus bilangan bulat.` };
    case "unrecognized_keys":
      return { message: `Field tidak dikenal: ${issue.keys.join(", ")}.` };
    default:
      return { message: ctx.defaultError };
  }
});

// Validasi body/query/params. Pesan error pertama dikirim sebagai `message`, semua error di `errors`.
export function parse(schema, data) {
  const r = schema.safeParse(data ?? {});
  if (!r.success) {
    const first = r.error.issues[0];
    throw badRequest(first?.message || "Data tidak valid.", {
      errors: r.error.issues.map((i) => ({ field: i.path.join(".") || null, message: i.message })),
    });
  }
  return r.data;
}

// ---------------------------------------------------------------------------
// Schema yang dipakai berulang
// ---------------------------------------------------------------------------
const trimmed = () => z.string().trim();

export const s = {
  // ID numerik di URL, mis. /admin/users/:id
  id: z.coerce.number().int().positive("ID tidak valid."),
  email: trimmed().toLowerCase().min(1).max(191).email(),
  name: trimmed()
    .min(2)
    .max(100)
    .regex(/^[\p{L}\p{M}\p{N}\s.'-]+$/u, "Nama hanya boleh berisi huruf, angka, spasi, titik, apostrof, dan tanda hubung."),
  // Nomor HP Indonesia: 08xx / +628xx / 628xx, 9-15 digit
  phone: trimmed()
    .transform((v) => v.replace(/[\s-]/g, ""))
    .refine((v) => v === "" || /^(\+62|62|0)8\d{7,12}$/.test(v), "Nomor HP tidak valid (contoh: 081234567890)."),
  password: z
    .string()
    .min(8)
    .max(72)
    .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), "Password harus berisi huruf dan angka."),
  // Password saat login: cukup tidak kosong (aturan kekuatan hanya saat membuat password)
  passwordInput: z.string().min(1).max(200),
  code: trimmed()
    .min(1)
    .max(30)
    .regex(/^[A-Za-z0-9_-]+$/, "Kode hanya boleh huruf, angka, - dan _."),
  otp: trimmed().regex(/^\d{6}$/, "Kode verifikasi harus 6 angka."),
  orderCode: trimmed().regex(/^DNM-\d{8}-[A-F0-9]{8}$/, "Kode order tidak valid."),
  hexColor: trimmed().regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Warna harus kode hex, mis. #ef4444."),
  urlOrEmpty: trimmed()
    .max(500)
    .refine((v) => v === "" || /^https?:\/\/[^\s]+$/i.test(v), "Harus berupa URL yang valid (http/https)."),
  pathOrUrl: trimmed()
    .max(500)
    .refine((v) => v === "" || v.startsWith("/") || /^https?:\/\/[^\s]+$/i.test(v), "Harus path (/...) atau URL http/https."),
  money: z.number().int().min(0).max(1_000_000_000),
  paging: z.object({
    page: z.coerce.number().int().min(1).max(100_000).default(1),
    per_page: z.coerce.number().int().min(1).max(100).default(20),
  }),
};

// Ukuran JSON (byte) untuk membatasi field bebas seperti snapshot.
export const jsonSize = (v) => {
  try {
    return Buffer.byteLength(JSON.stringify(v ?? null));
  } catch {
    return Infinity;
  }
};

// Dipakai route admin.
export const idParam = z.object({ id: s.id });
export const listQuery = (statuses) =>
  s.paging.extend({
    q: z.string().trim().max(100).optional(),
    status: z.enum(statuses).optional(),
  });

// Body PATCH tidak boleh kosong
export const notEmpty = (schema) =>
  schema.refine((b) => Object.values(b).some((v) => v !== undefined), { message: "Tidak ada data yang diubah." });

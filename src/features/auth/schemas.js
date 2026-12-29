import { z } from "zod";

const email = z.string().trim().min(1, "Email wajib diisi").email("Format email tidak valid");
const newPassword = z
  .string()
  .min(8, "Minimal 8 karakter")
  .regex(/[A-Za-z]/, "Harus mengandung huruf")
  .regex(/\d/, "Harus mengandung angka");

const matching = (field) => [
  (v) => v[field] === v.confirm,
  { path: ["confirm"], message: "Konfirmasi password tidak sama" },
];

export const loginSchema = z.object({ email, password: z.string().min(1, "Password wajib diisi") });
export const otpSchema = z.object({ otp: z.string().trim().regex(/^\d{6}$/, "Kode verifikasi harus 6 angka") });
export const forgotSchema = z.object({ email });
export const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Nama minimal 2 karakter"),
    email,
    password: newPassword,
    confirm: z.string(),
    ref: z.string().trim().max(30, "Kode referral maksimal 30 karakter").regex(/^[A-Za-z0-9_-]*$/, "Kode referral tidak valid"),
    terms: z.literal(true, { errorMap: () => ({ message: "Kamu perlu menyetujui syarat layanan" }) }),
  })
  .refine(...matching("password"));
export const resetSchema = z
  .object({ password: newPassword, confirm: z.string() })
  .refine(...matching("password"));
export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, "Password saat ini wajib diisi"),
    new_password: newPassword,
    confirm: z.string(),
  })
  .refine(...matching("new_password"));

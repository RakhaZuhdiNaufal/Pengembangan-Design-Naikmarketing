import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { authApi } from "@/api/auth";
import { errorMessage, fieldErrors } from "@/api/client";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "@/stores/toastStore";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardHeader } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { dateTime } from "@/lib/format";

// Aturan sama dengan backend: 8-72 karakter, huruf dan angka
const schema = z
  .object({
    current_password: z.string().min(1, "Password lama wajib diisi."),
    new_password: z
      .string()
      .min(8, "Password baru minimal 8 karakter.")
      .max(72, "Password baru maksimal 72 karakter.")
      .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), "Password harus berisi huruf dan angka."),
    new_password_confirmation: z.string().min(1, "Konfirmasi password baru wajib diisi."),
  })
  .refine((b) => b.new_password === b.new_password_confirmation, {
    message: "Konfirmasi password baru tidak cocok.",
    path: ["new_password_confirmation"],
  });

export function AccountPage() {
  const user = useAuthStore((s) => s.user);
  const { register, handleSubmit, formState, reset, setError } = useForm({ resolver: zodResolver(schema) });

  const onSubmit = async (values) => {
    try {
      const res = await authApi.changePassword(values);
      toast.success(res.message || "Password berhasil diperbarui.");
      reset();
    } catch (err) {
      const fields = fieldErrors(err);
      Object.entries(fields).forEach(([k, m]) => setError(k, { message: m }));
      if (!Object.keys(fields).length) toast.error(errorMessage(err));
    }
  };

  const e = formState.errors;
  return (
    <>
      <PageHeader title="Akun saya" description="Profil admin yang sedang login." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Profil" />
          <dl className="grid grid-cols-3 gap-y-3 px-5 py-4 text-sm">
            <dt className="text-text-dim">Nama</dt>
            <dd className="col-span-2 text-text">{user?.name}</dd>
            <dt className="text-text-dim">Email</dt>
            <dd className="col-span-2 text-text">{user?.email}</dd>
            <dt className="text-text-dim">Role</dt>
            <dd className="col-span-2 text-text">Admin</dd>
            <dt className="text-text-dim">Terdaftar</dt>
            <dd className="col-span-2 text-text">{dateTime(user?.created_at)}</dd>
          </dl>
        </Card>
        <Card>
          <CardHeader title="Ganti password" description="Perangkat lain yang login dengan akun ini akan dikeluarkan." />
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4 px-5 py-4">
            <Field label="Password lama" error={e.current_password?.message}>
              <Input type="password" autoComplete="current-password" error={e.current_password} {...register("current_password")} />
            </Field>
            <Field label="Password baru" hint="8-72 karakter, berisi huruf dan angka." error={e.new_password?.message}>
              <Input type="password" autoComplete="new-password" error={e.new_password} {...register("new_password")} />
            </Field>
            <Field label="Konfirmasi password baru" error={e.new_password_confirmation?.message}>
              <Input type="password" autoComplete="new-password" error={e.new_password_confirmation} {...register("new_password_confirmation")} />
            </Field>
            <Button type="submit" loading={formState.isSubmitting}>
              Simpan password
            </Button>
          </form>
        </Card>
      </div>
    </>
  );
}

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { register as registerAccount } from "../../api/auth.js";
import AuthLayout, { AuthAlert, AuthField, AuthLink, AuthSubmit } from "./AuthLayout.jsx";
import { registerSchema } from "./schemas.js";

export default function RegisterPage() {
  const navigate = useNavigate();
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "", confirm: "", terms: false },
  });
  const signUp = useMutation({
    mutationFn: ({ name, email, password }) => registerAccount({ name, email, password }),
    onSuccess: (_, { email }) => navigate("/verify-email", { state: { email }, replace: true }),
    meta: { inlineError: true },
  });
  const { errors } = formState;

  return (
    <AuthLayout title="Buat" accent="akun" desc="Mulai dengan plan Free.">
      <form noValidate onSubmit={handleSubmit((v) => signUp.mutate(v))} className="flex flex-col gap-5">
        <AuthField id="reg-name" label="Nama" autoComplete="name" error={errors.name} registration={register("name")} />
        <AuthField id="reg-email" label="Email" type="email" autoComplete="email" error={errors.email} registration={register("email")} />
        <AuthField id="reg-password" label="Password" type="password" autoComplete="new-password" placeholder="Min. 8 karakter, huruf dan angka" error={errors.password} registration={register("password")} />
        <AuthField id="reg-confirm" label="Konfirmasi password" type="password" autoComplete="new-password" error={errors.confirm} registration={register("confirm")} />
        <div>
          <label className="flex items-start gap-2.5 text-sm text-ink-muted">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-cobalt" aria-invalid={!!errors.terms} {...register("terms")} />
            Saya menyetujui syarat dan ketentuan layanan.
          </label>
          {errors.terms && <p className="mt-1.5 text-xs font-medium text-red-700">{errors.terms.message}</p>}
        </div>
        {signUp.isError && <AuthAlert>{signUp.error.message}</AuthAlert>}
        <AuthSubmit pending={signUp.isPending}>Daftar</AuthSubmit>
        <p className="text-sm text-ink-muted">
          Sudah punya akun? <AuthLink to="/login">Masuk</AuthLink>
        </p>
      </form>
    </AuthLayout>
  );
}

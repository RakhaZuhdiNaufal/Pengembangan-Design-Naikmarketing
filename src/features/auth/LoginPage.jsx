import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertTriangle } from "lucide-react";
import { authApi } from "@/api/auth";
import { errorMessage } from "@/api/client";
import { useAuthStore } from "@/stores/authStore";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";

const schema = z.object({
  email: z.string().trim().min(1, "Email wajib diisi.").email("Format email tidak valid."),
  password: z.string().min(1, "Password wajib diisi."),
});

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { setSession, notice, clearNotice } = useAuthStore();
  const [error, setError] = useState("");
  const { register, handleSubmit, formState } = useForm({ resolver: zodResolver(schema) });

  const onSubmit = async (values) => {
    setError("");
    clearNotice();
    try {
      const res = await authApi.login(values.email, values.password);
      if (res.user?.role !== "admin") {
        // Login sukses tapi bukan admin: token langsung dicabut, tidak disimpan
        await authApi.revoke(res.access_token);
        setError("Akun ini bukan admin. Gunakan akun admin untuk masuk ke panel.");
        return;
      }
      setSession(res.access_token, res.user);
      navigate(location.state?.from || "/dashboard", { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const message = error || notice;

  return (
    <div className="flex min-h-full items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <img src="/logo.png" alt="Logo Design Naikmarketing" className="mb-4 h-16 w-16 rounded-full shadow-panel" />
          <h1 className="text-lg font-semibold text-text">Panel Admin</h1>
          <p className="mt-1 text-sm text-text-dim">Design Naikmarketing</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4 rounded-xl border border-border bg-bg-panel p-6">
          {message && (
            <div role="alert" className="flex gap-2 rounded-lg bg-bad/10 px-3 py-2.5 text-sm text-bad">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{message}</span>
            </div>
          )}
          <Field label="Email" error={formState.errors.email?.message}>
            <Input type="email" autoComplete="username" autoFocus error={formState.errors.email} {...register("email")} />
          </Field>
          <Field label="Password" error={formState.errors.password?.message}>
            <Input type="password" autoComplete="current-password" error={formState.errors.password} {...register("password")} />
          </Field>
          <Button type="submit" className="w-full" loading={formState.isSubmitting}>
            Masuk
          </Button>
        </form>
      </div>
    </div>
  );
}

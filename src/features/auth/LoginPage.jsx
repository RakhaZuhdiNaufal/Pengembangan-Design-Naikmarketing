import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useLocation } from "react-router-dom";
import { login } from "../../api/auth.js";
import AuthLayout, { AuthAlert, AuthField, AuthLink, AuthSubmit } from "./AuthLayout.jsx";
import { loginSchema } from "./schemas.js";

export default function LoginPage() {
  const { state } = useLocation();
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: state?.email ?? "", password: "" },
  });
  // Setelah berhasil, GuestOnly yang mengarahkan ke halaman tujuan.
  const signIn = useMutation({ mutationFn: login, meta: { inlineError: true } });

  return (
    <AuthLayout title="Masuk ke" accent="Studio">
      <form noValidate onSubmit={handleSubmit((v) => signIn.mutate(v))} className="flex flex-col gap-5">
        {state?.notice && <AuthAlert tone="success">{state.notice}</AuthAlert>}
        <AuthField id="login-email" label="Email" type="email" autoComplete="email" error={formState.errors.email} registration={register("email")} />
        <AuthField id="login-password" label="Password" type="password" autoComplete="current-password" error={formState.errors.password} registration={register("password")} />
        {signIn.isError && <AuthAlert>{signIn.error.message}</AuthAlert>}
        {signIn.error?.code === "EMAIL_NOT_VERIFIED" && (
          <AuthLink to="/verify-email" state={{ email: signIn.variables.email }}>Masukkan kode verifikasi</AuthLink>
        )}
        <div className="flex items-center justify-between gap-4">
          <AuthLink to="/forgot-password">Lupa password?</AuthLink>
          <AuthSubmit pending={signIn.isPending}>Masuk</AuthSubmit>
        </div>
      </form>
    </AuthLayout>
  );
}

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { forgotPassword } from "../../api/auth.js";
import AuthLayout, { AuthAlert, AuthField, AuthLink, AuthSubmit } from "./AuthLayout.jsx";
import { forgotSchema } from "./schemas.js";

export default function ForgotPasswordPage() {
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: "" },
  });
  const send = useMutation({ mutationFn: ({ email }) => forgotPassword(email), meta: { inlineError: true } });

  return (
    <AuthLayout title="Lupa" accent="password" desc="Masukkan email akunmu, kami kirim tautan untuk membuat password baru.">
      {send.isSuccess ? (
        <AuthAlert tone="success">Kalau email itu terdaftar, tautan reset sudah dikirim. Tautan berlaku 1 jam.</AuthAlert>
      ) : (
        <form noValidate onSubmit={handleSubmit((v) => send.mutate(v))} className="flex flex-col gap-5">
          <AuthField id="forgot-email" label="Email" type="email" autoComplete="email" error={formState.errors.email} registration={register("email")} />
          {send.isError && <AuthAlert>{send.error.message}</AuthAlert>}
          <AuthSubmit pending={send.isPending}>Kirim tautan</AuthSubmit>
        </form>
      )}
      <AuthLink to="/login">Kembali ke halaman masuk</AuthLink>
    </AuthLayout>
  );
}

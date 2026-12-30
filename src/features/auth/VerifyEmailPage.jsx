import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { verifyEmail } from "../../api/auth.js";
import { KeyRound } from "lucide-react";
import AuthLayout, { AuthAlert, AuthField, AuthLink, AuthSubmit } from "./AuthLayout.jsx";
import ResendVerification from "./ResendVerification.jsx";
import { otpSchema } from "./schemas.js";

const VERIFIED = "Email berhasil diverifikasi. Silakan masuk.";

export default function VerifyEmailPage() {
  const token = useSearchParams()[0].get("token");
  return token ? <VerifyByLink token={token} /> : <VerifyByCode />;
}

function VerifyByLink({ token }) {
  // Query, bukan mutation di effect: token sekali pakai, StrictMode menjalankan effect dua kali.
  const { isSuccess, error } = useQuery({
    queryKey: ["verify-email", token],
    queryFn: () => verifyEmail({ token }).then(() => true),
    retry: false,
    staleTime: Infinity,
  });

  if (isSuccess) return <Navigate to="/login" state={{ notice: VERIFIED }} replace />;

  return (
    <AuthLayout title="Verifikasi" accent="email" desc={error ? undefined : "Sedang memverifikasi emailmu…"}>
      {error && <AuthAlert>{error.message} Masuk dengan akunmu untuk meminta verifikasi baru.</AuthAlert>}
      <AuthLink to="/login">Kembali ke halaman masuk</AuthLink>
    </AuthLayout>
  );
}

function VerifyByCode() {
  const { email, emailFailed = false } = useLocation().state ?? {};
  const [notSent, setNotSent] = useState(emailFailed);
  const navigate = useNavigate();
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(otpSchema),
    defaultValues: { otp: "" },
  });
  const verify = useMutation({
    mutationFn: ({ otp }) => verifyEmail({ email, otp }),
    onSuccess: () =>
      navigate("/login", { state: { email, notice: VERIFIED }, replace: true }),
    meta: { inlineError: true },
  });

  if (!email) return <Navigate to="/login" replace />;

  return (
    <AuthLayout title="Verifikasi" accent="email" desc={notSent ? undefined : `Masukkan kode 6 angka yang dikirim ke ${email}. Kode berlaku 10 menit.`}>
      {notSent && <AuthAlert>Akunmu sudah dibuat, tapi kode verifikasi gagal dikirim ke {email}. Klik &ldquo;Kirim ulang kode&rdquo; untuk mencoba lagi.</AuthAlert>}
      <form noValidate onSubmit={handleSubmit((v) => verify.mutate(v))} className="flex flex-col gap-5">
        <AuthField id="verify-otp" label="Kode verifikasi" icon={KeyRound} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456" error={formState.errors.otp} registration={register("otp")} />
        {verify.isError && <AuthAlert>{verify.error.message}</AuthAlert>}
        <AuthSubmit pending={verify.isPending}>Verifikasi</AuthSubmit>
      </form>
      <ResendVerification email={email} onSent={() => setNotSent(false)} />
      <AuthLink to="/login" state={{ email }}>Kembali ke halaman masuk</AuthLink>
    </AuthLayout>
  );
}

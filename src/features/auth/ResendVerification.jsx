import { useMutation } from "@tanstack/react-query";
import { resendVerification } from "../../api/auth.js";
import { AuthAlert } from "./AuthLayout.jsx";

export default function ResendVerification({ email, onSent }) {
  const resend = useMutation({ mutationFn: () => resendVerification(email), onSuccess: onSent, meta: { inlineError: true } });
  return (
    <div className="flex flex-col gap-3">
      {resend.isSuccess && <AuthAlert tone="success">Kode baru sudah dikirim. Kode lama tidak berlaku lagi.</AuthAlert>}
      {resend.isError && <AuthAlert>{resend.error.message}</AuthAlert>}
      <button
        type="button"
        disabled={resend.isPending}
        onClick={() => resend.mutate()}
        className="self-start text-sm font-semibold text-cobalt underline-offset-4 hover:underline disabled:opacity-60"
      >
        Kirim ulang kode
      </button>
    </div>
  );
}

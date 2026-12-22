import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { resetPassword } from "../../api/auth.js";
import AuthLayout, { AuthAlert, AuthField, AuthLink, AuthSubmit } from "./AuthLayout.jsx";
import { resetSchema } from "./schemas.js";

export default function ResetPasswordPage() {
  const token = useSearchParams()[0].get("token");
  const navigate = useNavigate();
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: "", confirm: "" },
  });
  const reset = useMutation({
    mutationFn: ({ password }) => resetPassword({ token, password }),
    meta: { inlineError: true },
    onSuccess: () =>
      navigate("/login", { replace: true, state: { notice: "Password baru tersimpan. Silakan masuk." } }),
  });

  return (
    <AuthLayout title="Password" accent="baru">
      {token ? (
        <form noValidate onSubmit={handleSubmit((v) => reset.mutate(v))} className="flex flex-col gap-5">
          <AuthField id="reset-password" label="Password baru" type="password" autoComplete="new-password" error={formState.errors.password} registration={register("password")} />
          <AuthField id="reset-confirm" label="Konfirmasi password" type="password" autoComplete="new-password" error={formState.errors.confirm} registration={register("confirm")} />
          {reset.isError && <AuthAlert>{reset.error.message}</AuthAlert>}
          <AuthSubmit pending={reset.isPending}>Simpan password</AuthSubmit>
        </form>
      ) : (
        <AuthAlert>Tautan reset tidak lengkap.</AuthAlert>
      )}
      <AuthLink to="/forgot-password">Minta tautan baru</AuthLink>
    </AuthLayout>
  );
}

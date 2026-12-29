import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { getSessions, updateName, updatePassword, uploadAvatar } from "../../api/account.js";
import { logout } from "../../api/auth.js";
import { queryClient } from "../../api/queryClient.js";
import ConfirmButton from "../../components/ConfirmButton.jsx";
import { Card, ErrorText, Page, QueryView, StatusBadge } from "../../components/feedback.jsx";
import { useAuth } from "../../hooks/useAuth.js";
import { dateTime } from "../../lib/format.js";
import { useUiStore } from "../../stores/uiStore.js";
import { changePasswordSchema } from "../auth/schemas.js";

const MAX_AVATAR = 2 * 1024 * 1024;
const refreshMe = () => queryClient.invalidateQueries({ queryKey: ["me"] });

function Field({ id, label, error, registration, ...rest }) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-text-mut mb-1.5">{label}</label>
      <input id={id} className="input" aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} {...rest} {...registration} />
      {error && <p id={`${id}-error`} className="mt-1 text-xs text-red-600 dark:text-red-400">{error.message}</p>}
    </div>
  );
}

function Identity({ user }) {
  const notify = useUiStore((s) => s.notify);
  const [avatarError, setAvatarError] = useState("");
  const { register, handleSubmit, formState } = useForm({ values: { name: user.name } });
  const save = useMutation({
    mutationFn: ({ name }) => updateName(name.trim()),
    onSuccess: () => {
      refreshMe();
      notify("Nama tersimpan.");
    },
  });
  const avatar = useMutation({ mutationFn: uploadAvatar, onSuccess: refreshMe });
  const onAvatar = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const valid = file.type.startsWith("image/") && file.size <= MAX_AVATAR;
    setAvatarError(valid ? "" : "Avatar harus berupa gambar, maksimal 2 MB.");
    if (valid) avatar.mutate(file);
  };

  return (
    <Card title="Profil">
      <div className="flex items-center gap-4 mb-5">
        {user.avatar_url ? (
          <img src={user.avatar_url} alt="" className="w-14 h-14 rounded-full object-cover" />
        ) : (
          <span className="w-14 h-14 rounded-full bg-accent text-accent-on flex items-center justify-center text-xl font-bold">{user.name.charAt(0)}</span>
        )}
        <label className="btn-ghost cursor-pointer focus-within:border-accent">
          {avatar.isPending ? "Mengunggah…" : "Ganti avatar"}
          <input type="file" accept="image/*" className="sr-only" onChange={onAvatar} disabled={avatar.isPending} />
        </label>
      </div>
      <ErrorText>{avatarError}</ErrorText>
      <p className="flex items-center gap-2 text-[13px] text-text-mut">Status akun <StatusBadge status={user.status} /></p>
      <form noValidate onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-4 mt-4">
        <Field id="profile-name" label="Nama" autoComplete="name" error={formState.errors.name} registration={register("name", { validate: (v) => v.trim().length >= 2 || "Nama minimal 2 karakter" })} />
        <Field id="profile-email" label="Email" value={user.email} readOnly />
        <button type="submit" disabled={save.isPending} className="btn-primary disabled:opacity-50">Simpan</button>
      </form>
    </Card>
  );
}

function Password() {
  const notify = useUiStore((s) => s.notify);
  const { register, handleSubmit, formState, reset } = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { current_password: "", new_password: "", confirm: "" },
  });
  const change = useMutation({
    meta: { inlineError: true },
    mutationFn: ({ current_password, new_password }) => updatePassword({ current_password, new_password }),
    onSuccess: () => {
      reset();
      notify("Password diganti.");
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
    },
  });
  const { errors } = formState;
  return (
    <Card title="Ganti password">
      <form noValidate onSubmit={handleSubmit((v) => change.mutate(v))} className="space-y-4">
        <Field id="pw-current" label="Password saat ini" type="password" autoComplete="current-password" error={errors.current_password} registration={register("current_password")} />
        <Field id="pw-new" label="Password baru" type="password" autoComplete="new-password" error={errors.new_password} registration={register("new_password")} />
        <Field id="pw-confirm" label="Konfirmasi password" type="password" autoComplete="new-password" error={errors.confirm} registration={register("confirm")} />
        <ErrorText>{change.error?.message}</ErrorText>
        <button type="submit" disabled={change.isPending} className="btn-primary disabled:opacity-50">Ganti password</button>
      </form>
    </Card>
  );
}

function Sessions() {
  const query = useQuery({ queryKey: ["sessions"], queryFn: getSessions });
  const signOut = useMutation({ mutationFn: logout });
  return (
    <Card title="Perangkat yang masuk">
      <QueryView query={query}>
        {(sessions) => (
          <ul className="divide-y divide-border">
            {sessions.map((s) => (
              <li key={s.id} className="py-2.5 text-[13px]">
                <p className="text-text break-words">{s.user_agent}{s.is_current && <strong> (perangkat ini)</strong>}</p>
                <p className="text-[11px] text-text-dim">{s.ip} · {dateTime(s.last_used_at)}</p>
              </li>
            ))}
          </ul>
        )}
      </QueryView>
      <div className="flex flex-wrap gap-2 mt-4">
        <button type="button" onClick={() => signOut.mutate()} disabled={signOut.isPending} className="btn-ghost disabled:opacity-50">Keluar</button>
        <ConfirmButton onConfirm={() => signOut.mutate({ everywhere: true })} disabled={signOut.isPending} confirmLabel="Yakin keluar semua?">Keluar dari semua perangkat</ConfirmButton>
      </div>
    </Card>
  );
}

export default function ProfilePage() {
  const { query } = useAuth();
  return (
    <Page title="Profil & keamanan">
      <QueryView query={query}>
        {(user) => (
        <div className="grid gap-5 md:grid-cols-2 items-start">
          <Identity user={user} />
          <Password />
          <Sessions />
        </div>
        )}
      </QueryView>
    </Page>
  );
}

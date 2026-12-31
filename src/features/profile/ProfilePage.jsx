import { useState } from "react";
import { useForm } from "react-hook-form";
import { useMutation, useQuery } from "@tanstack/react-query";
import { BadgeCheck, Camera, CircleUserRound, Loader2 } from "lucide-react";
import { updateName, uploadAvatar } from "../../api/account.js";
import { getSubscription } from "../../api/billing.js";
import { queryClient } from "../../api/queryClient.js";
import { ErrorText, QueryView, StatusBadge } from "../../components/feedback.jsx";
import { useAuth } from "../../hooks/useAuth.js";
import { date } from "../../lib/format.js";
import { useUiStore } from "../../stores/uiStore.js";
import { AccountPage, Field, Panel, Row, RowAction } from "./parts.jsx";

const MAX_AVATAR = 2 * 1024 * 1024;
const GRID = {
  backgroundImage: "linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)",
  backgroundSize: "58px 58px",
  maskImage: "linear-gradient(to left, black, transparent 85%)",
  WebkitMaskImage: "linear-gradient(to left, black, transparent 85%)",
};
const refreshMe = () => queryClient.invalidateQueries({ queryKey: ["me"] });

function Hero({ user }) {
  const [avatarError, setAvatarError] = useState("");
  const avatar = useMutation({ mutationFn: uploadAvatar, onSuccess: refreshMe });
  const onAvatar = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const valid = file.type.startsWith("image/") && file.size <= MAX_AVATAR;
    setAvatarError(valid ? "" : "Avatar harus berupa gambar, maksimal 2 MB.");
    if (valid) avatar.mutate(file);
  };

  return (
    <header className="relative px-5 lg:px-8 xl:px-10 pt-6 pb-8">
      <div aria-hidden="true" className="absolute inset-0 -z-10 opacity-40" style={GRID} />
      <div className="relative w-28 h-28 mb-4">
        {user.avatar_url ? (
          <img src={user.avatar_url} alt="" className="w-full h-full rounded-full object-cover" />
        ) : (
          <span className="w-full h-full rounded-full bg-accent text-accent-on flex items-center justify-center text-4xl font-bold">{user.name.charAt(0)}</span>
        )}
        <label title="Ganti avatar" className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-bg-panel border border-border text-text-mut hover:text-text flex items-center justify-center cursor-pointer focus-within:border-accent">
          {avatar.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
          <input type="file" accept="image/*" aria-label="Ganti avatar" className="sr-only" onChange={onAvatar} disabled={avatar.isPending} />
        </label>
      </div>
      <h1 className="text-3xl font-semibold text-text font-headline tracking-tight break-words">
        {user.name}
        {user.email_verified_at && <BadgeCheck role="img" aria-label="Email terverifikasi" className="inline-block align-super w-5 h-5 ml-1 fill-blue-500 text-white" />}
      </h1>
      <p className="mt-1 text-sm text-text-mut break-words">{user.email}</p>
      {avatarError && <div className="mt-3 max-w-md"><ErrorText>{avatarError}</ErrorText></div>}
    </header>
  );
}

function NameForm({ user, onDone }) {
  const notify = useUiStore((s) => s.notify);
  const { register, handleSubmit, formState } = useForm({ defaultValues: { name: user.name } });
  const save = useMutation({
    mutationFn: ({ name }) => updateName(name.trim()),
    onSuccess: () => {
      refreshMe();
      notify("Nama tersimpan.");
      onDone();
    },
  });
  return (
    <form noValidate onSubmit={handleSubmit((v) => save.mutate(v))} className="px-5 py-4 space-y-4">
      <Field id="profile-name" label="Nama lengkap" autoComplete="name" autoFocus error={formState.errors.name} registration={register("name", { validate: (v) => v.trim().length >= 2 || "Nama minimal 2 karakter" })} />
      <div className="flex gap-2">
        <button type="submit" disabled={save.isPending} className="btn-primary disabled:opacity-50">Simpan</button>
        <button type="button" onClick={onDone} className="btn-ghost">Batal</button>
      </div>
    </form>
  );
}

function Details({ user }) {
  const [editing, setEditing] = useState(false);
  const { data: subscription } = useQuery({ queryKey: ["subscription"], queryFn: getSubscription });
  return (
    <Panel title="Data diri">
      {editing ? (
        <NameForm user={user} onDone={() => setEditing(false)} />
      ) : (
        <Row label="Nama lengkap" action={<RowAction onClick={() => setEditing(true)} aria-label="Ubah nama">Ubah</RowAction>}>{user.name}</Row>
      )}
      <Row label="Email">{user.email}</Row>
      <Row label="Status akun"><StatusBadge status={user.status} /></Row>
      <Row label="Plan">{subscription?.plan.name ?? "-"}</Row>
      {user.plan.slug !== "free" && user.plan.current_period_end && <Row label="Berlaku sampai">{date(user.plan.current_period_end)}</Row>}
    </Panel>
  );
}

export default function ProfilePage() {
  const { query } = useAuth();
  return (
    <QueryView query={query}>
      {(user) => (
        <AccountPage icon={CircleUserRound} title="Profil">
          <Hero user={user} />
          <div className="px-5 lg:px-8 xl:px-10"><Details user={user} /></div>
        </AccountPage>
      )}
    </QueryView>
  );
}

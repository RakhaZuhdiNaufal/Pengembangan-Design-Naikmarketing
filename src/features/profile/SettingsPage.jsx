import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Bell, Headset, Monitor, ShieldCheck, Smartphone } from "lucide-react";
import { Navigate, useParams } from "react-router-dom";
import { getSessions, updatePassword } from "../../api/account.js";
import { logout } from "../../api/auth.js";
import { queryClient } from "../../api/queryClient.js";
import ConfirmButton from "../../components/ConfirmButton.jsx";
import { ErrorText, QueryView } from "../../components/feedback.jsx";
import { CONFIG } from "../../config.js";
import { useAuth } from "../../hooks/useAuth.js";
import { deviceName, isPhone } from "../../lib/device.js";
import { date, dateTime } from "../../lib/format.js";
import { useUiStore } from "../../stores/uiStore.js";
import { changePasswordSchema } from "../auth/schemas.js";
import NotificationSettings from "../notifications/NotificationSettings.jsx";
import NotificationsPage from "../notifications/NotificationsPage.jsx";
import SupportChat from "../support/SupportChat.jsx";
import ProfilePage from "./ProfilePage.jsx";
import { AccountPage, Field, Panel, Row, RowAction } from "./parts.jsx";

function PasswordForm({ onDone }) {
  const notify = useUiStore((s) => s.notify);
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { current_password: "", new_password: "", confirm: "" },
  });
  const change = useMutation({
    meta: { inlineError: true },
    mutationFn: ({ current_password, new_password }) => updatePassword({ current_password, new_password }),
    onSuccess: () => {
      notify("Password diganti. Perangkat lain otomatis keluar.");
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
      onDone();
    },
  });
  const { errors } = formState;
  return (
    <form noValidate onSubmit={handleSubmit((v) => change.mutate(v))} className="px-5 py-4 space-y-4">
      <Field id="pw-current" label="Password saat ini" type="password" autoComplete="current-password" autoFocus error={errors.current_password} registration={register("current_password")} />
      <Field id="pw-new" label="Password baru" type="password" autoComplete="new-password" error={errors.new_password} registration={register("new_password")} />
      <Field id="pw-confirm" label="Konfirmasi password" type="password" autoComplete="new-password" error={errors.confirm} registration={register("confirm")} />
      <ErrorText>{change.error?.message}</ErrorText>
      <div className="flex gap-2">
        <button type="submit" disabled={change.isPending} className="btn-primary disabled:opacity-50">Simpan</button>
        <button type="button" onClick={onDone} className="btn-ghost">Batal</button>
      </div>
    </form>
  );
}

function Devices() {
  const query = useQuery({ queryKey: ["sessions"], queryFn: getSessions });
  const signOutAll = useMutation({ mutationFn: () => logout({ everywhere: true }) });
  return (
    <Panel title="Perangkat yang masuk">
      <QueryView query={query}>
        {(sessions) => sessions.map((s) => {
          const Icon = isPhone(s.user_agent) ? Smartphone : Monitor;
          return (
            <div key={s.id} className="flex items-center gap-4 px-5 py-3.5 text-sm">
              <Icon aria-hidden="true" className="w-5 h-5 shrink-0 text-text-mut" />
              <div className="flex-1 min-w-0">
                <p className="text-text break-words">{deviceName(s.user_agent)}</p>
                <p className="text-xs text-text-mut break-words">Terakhir aktif {dateTime(s.last_used_at)} · IP {s.ip}</p>
              </div>
              {s.is_current && <span className="shrink-0 text-xs font-semibold text-accent">Perangkat ini</span>}
            </div>
          );
        })}
      </QueryView>
      <Row label="Semua perangkat" action={<ConfirmButton onConfirm={() => signOutAll.mutate()} disabled={signOutAll.isPending} confirmLabel="Yakin keluar semua?">Keluar dari semua</ConfirmButton>}>Termasuk perangkat ini</Row>
    </Panel>
  );
}

function Security() {
  const [editing, setEditing] = useState(false);
  const { user } = useAuth();
  return (
    <div className="space-y-6">
      <Panel title="Login">
        <Row label="Email">{user?.email}</Row>
        <Row label="Verifikasi email">{user?.email_verified_at ? `Terverifikasi sejak ${date(user.email_verified_at)}` : "Belum terverifikasi"}</Row>
        {editing ? (
          <PasswordForm onDone={() => setEditing(false)} />
        ) : (
          <Row label="Password" action={<RowAction onClick={() => setEditing(true)} aria-label="Ganti password">Ganti</RowAction>}>••••••••</Row>
        )}
      </Panel>
      <Devices />
    </div>
  );
}

function CustomerService() {
  const contacts = [
    { name: "Instagram", handle: CONFIG.instagramHandle, url: CONFIG.instagramUrl },
    { name: "Facebook", handle: CONFIG.facebookHandle, url: CONFIG.facebookUrl },
  ].filter((c) => c.url);
  return (
    <div className="space-y-6">
      <SupportChat />
      <Panel title="Kontak lain">
        {contacts.map((c) => (
          <a key={c.name} href={c.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-4 px-5 py-3.5 text-sm hover:bg-bg-elev">
            <span className="flex-1 min-w-0">
              <span className="block text-text-mut">{c.name}</span>
              <span className="block break-words text-text">{c.handle}</span>
            </span>
            <span className="shrink-0 text-[13px] font-semibold text-accent">Hubungi</span>
          </a>
        ))}
      </Panel>
    </div>
  );
}

function Notifications() {
  return (
    <div className="space-y-8">
      <NotificationSettings />
      <NotificationsPage />
    </div>
  );
}

const SECTIONS = {
  notifications: { icon: Bell, title: "Notifikasi", Content: Notifications },
  security: { icon: ShieldCheck, title: "Keamanan", Content: Security },
  support: { icon: Headset, title: "Customer Service", Content: CustomerService },
};

export default function SettingsPage() {
  const { section } = useParams();
  if (section === "profile") return <ProfilePage />;
  if (!SECTIONS[section]) return <Navigate to="/app/settings/profile" replace />;
  const { icon, title, Content } = SECTIONS[section];
  return (
    <AccountPage icon={icon} title={title}>
      <div className="px-5 lg:px-8 xl:px-10 pt-6"><Content /></div>
    </AccountPage>
  );
}

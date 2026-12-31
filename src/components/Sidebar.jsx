import { useMutation } from "@tanstack/react-query";
import { NavLink } from "react-router-dom";
import {
  Store,
  LayoutDashboard,
  Images,
  History,
  CreditCard,
  TicketPercent,
  UserRound,
  Lock,
  ArrowLeft,
  Bell,
  Headset,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { logout } from "../api/auth.js";
import { CONFIG } from "../config.js";
import { MODES } from "../features/studio/data/services.js";
import { usePlanAccess } from "../hooks/usePlanAccess.js";
import QuotaMeter from "./QuotaMeter.jsx";

const ACCOUNT_LINKS = [
  { to: "/app/gallery", icon: Images, label: "Galeri" },
  { to: "/app/history", icon: History, label: "Riwayat" },
  { to: "/app/billing", icon: CreditCard, label: "Plan & tagihan" },
  { to: "/app/voucher", icon: TicketPercent, label: "Voucher" },
  { to: "/app/settings/profile", icon: UserRound, label: "Profil" },
];

const SETTINGS_LINKS = [
  { to: "/app/settings/profile", icon: UserRound, label: "Profil" },
  { to: "/app/settings/notifications", icon: Bell, label: "Notifikasi" },
  { to: "/app/settings/security", icon: ShieldCheck, label: "Keamanan" },
  { to: "/app/settings/support", icon: Headset, label: "Customer Service" },
];

// Saat terlipat tombol jadi kotak ikon di tengah; label disembunyikan dan
// dipindah ke atribut title supaya tetap bisa dikenali saat di-hover.
const btnClass = (collapsed, isActive) => `
  flex items-center gap-3 w-full ${collapsed ? "justify-center px-0" : "px-3.5"} py-3 rounded-xl transition-all duration-200 shrink-0 text-left
  ${
    isActive
      ? "bg-[var(--accent)] text-white shadow-md font-semibold"
      : "text-text-mut hover:bg-bg-elev hover:text-text border border-transparent font-medium"
  }
`;

function Shell({ collapsed, drawer, children }) {
  return (
    <aside
      className={`bg-bg-panel border-r border-border ${
        collapsed ? "w-[76px]" : "w-[250px]"
      } shrink-0 flex flex-col pt-5 pb-5 px-3 gap-1.5 ${
        drawer ? "h-full shadow-2xl" : "sticky top-14 self-start lg:top-0"
      } z-40 overflow-y-auto overflow-x-hidden transition-all duration-300 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none']`}
      style={{
        // Sebagai laci tingginya diatur induknya (top-16 bottom-0); sebagai
        // kolom tetap ia menghitung sendiri terhadap tinggi layar.
        height: drawer ? "100%" : "calc(100dvh - 4rem)",
        paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))",
      }}
    >
      {children}
    </aside>
  );
}

// Menggantikan sidebar utama selama halaman Pengaturan dibuka.
export function SettingsSidebar({ collapsed = false, drawer = false, onNavigate }) {
  const signOut = useMutation({ mutationFn: () => logout() });
  const content = (Icon, label) => (
    <>
      <Icon className="w-[22px] h-[22px] shrink-0" />
      {!collapsed && <span className="text-[14px] truncate">{label}</span>}
    </>
  );
  return (
    <Shell collapsed={collapsed} drawer={drawer}>
      <NavLink to="/app" end onClick={onNavigate} className={btnClass(collapsed, false)} title="Kembali ke dashboard">
        {content(ArrowLeft, "Kembali")}
      </NavLink>
      {!collapsed && <p className="px-3.5 pt-3 pb-1 text-[13px] text-text-dim">Pengaturan</p>}
      {SETTINGS_LINKS.map(({ to, icon, label }) => (
        <NavLink key={to} to={to} onClick={onNavigate} className={({ isActive }) => btnClass(collapsed, isActive)} title={label}>
          {content(icon, label)}
        </NavLink>
      ))}
      <div className="w-full h-px bg-border my-2 shrink-0" />
      <button type="button" onClick={() => signOut.mutate()} disabled={signOut.isPending} className={`${btnClass(collapsed, false)} disabled:opacity-50`} title="Keluar">
        {content(LogOut, "Keluar")}
      </button>
    </Shell>
  );
}

export default function Sidebar({
  collapsed = false,
  drawer = false,
  mode,
  onChangeMode,
  onNavigate,
  onOpenReseller,
}) {
  const { accessOf } = usePlanAccess();

  const getBtnClass = (isActive) => btnClass(collapsed, isActive);
  const divider = <div className="w-full h-px bg-border my-2 shrink-0" />;

  return (
    <Shell collapsed={collapsed} drawer={drawer}>
      {!collapsed && (
        <div className="shrink-0 mb-2">
          <QuotaMeter />
        </div>
      )}

      {/* Jalan pulang ke dashboard. Sengaja di atas daftar mode dan dipisah
          garis, karena ia bukan salah satu mode generate. */}
      <NavLink to="/app" end onClick={onNavigate} className={({ isActive }) => getBtnClass(isActive)} title="Dashboard">
        <LayoutDashboard className="w-[22px] h-[22px] shrink-0" />
        {!collapsed && <span className="text-[14px] truncate">Dashboard</span>}
      </NavLink>

      {divider}

      {!collapsed && (
        <div className="text-[10px] font-bold font-mono uppercase tracking-widest text-text-dim px-2 mb-1 mt-1">
          Menu Utama
        </div>
      )}

      {MODES.map((m) => {
        const Icon = m.icon;
        const active = mode === m.id;
        const access = accessOf(m.id);
        return (
          <button
            key={m.id}
            type="button"
            onClick={() => onChangeMode(m.id)}
            className={`${getBtnClass(active)} ${access === "open" ? "" : "opacity-60"}`}
            title={m.label}
          >
            <Icon className="w-[22px] h-[22px] shrink-0" strokeWidth={active ? 2.5 : 2} />
            {!collapsed && <span className="text-[14px] truncate">{m.label}</span>}
            {!collapsed && access === "locked" && <Lock className="w-3.5 h-3.5 ml-auto shrink-0" aria-label="Terkunci" />}
            {!collapsed && access === "inactive" && <span className="ml-auto text-[11px]">Nonaktif</span>}
          </button>
        );
      })}

      {divider}

      {ACCOUNT_LINKS.map(({ to, icon: Icon, label }) => (
        <NavLink key={to} to={to} onClick={onNavigate} className={({ isActive }) => getBtnClass(isActive)} title={label}>
          <Icon className="w-[22px] h-[22px] shrink-0" />
          {!collapsed && <span className="text-[14px] truncate">{label}</span>}
        </NavLink>
      ))}

      {CONFIG.showResellerTier && CONFIG.resellerPaymentUrl && (
        <>
          {divider}
          <button type="button" onClick={onOpenReseller} className={getBtnClass(false)} title="Hak Jual Kembali">
            <Store className="w-[22px] h-[22px] shrink-0" />
            {!collapsed && <span className="text-[14px] truncate">Hak Jual Kembali</span>}
          </button>
        </>
      )}
    </Shell>
  );
}

import { NavLink } from "react-router-dom";
import {
  Wand2,
  ImagePlus,
  Store,
  LayoutDashboard,
  Images,
  History,
  CreditCard,
  UserRound,
  Lock,
} from "lucide-react";
import { CONFIG } from "../config.js";
import { MODES } from "../features/studio/data/services.js";
import { usePlanAccess } from "../hooks/usePlanAccess.js";
import QuotaMeter from "./QuotaMeter.jsx";

const ACCOUNT_LINKS = [
  { to: "/app/gallery", icon: Images, label: "Galeri" },
  { to: "/app/history", icon: History, label: "Riwayat" },
  { to: "/app/billing", icon: CreditCard, label: "Plan & tagihan" },
  { to: "/app/profile", icon: UserRound, label: "Profil" },
];

export default function Sidebar({
  collapsed = false,
  drawer = false,
  mode,
  onChangeMode,
  onNavigate,
  onOpenDemo,
  onOpenReseller,
}) {
  const { accessOf } = usePlanAccess();

  // Saat terlipat tombol jadi kotak ikon di tengah; label disembunyikan dan
  // dipindah ke atribut title supaya tetap bisa dikenali saat di-hover.
  const getBtnClass = (isActive) => `
    flex items-center gap-3 w-full ${collapsed ? "justify-center px-0" : "px-3.5"} py-3 rounded-xl transition-all duration-200 shrink-0 text-left
    ${
      isActive
        ? "bg-[var(--accent)] text-white shadow-md font-semibold"
        : "text-text-mut hover:bg-bg-elev hover:text-text border border-transparent font-medium"
    }
  `;
  const divider = <div className="w-full h-px bg-border my-2 shrink-0" />;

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
      <NavLink to="/app/generate" onClick={onNavigate} className={({ isActive }) => getBtnClass(isActive)} title="Generate Gambar">
        <ImagePlus className="w-[22px] h-[22px] shrink-0" />
        {!collapsed && <span className="text-[14px] truncate">Generate Gambar</span>}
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

      {divider}

      <button type="button" onClick={onOpenDemo} className={getBtnClass(false)} title="Randomize Demo">
        <Wand2 className="w-[22px] h-[22px] shrink-0" />
        {!collapsed && <span className="text-[14px] truncate">Randomize Demo</span>}
      </button>

      {CONFIG.showResellerTier && CONFIG.resellerPaymentUrl && (
        <button type="button" onClick={onOpenReseller} className={getBtnClass(false)} title="Hak Jual Kembali">
          <Store className="w-[22px] h-[22px] shrink-0" />
          {!collapsed && <span className="text-[14px] truncate">Hak Jual Kembali</span>}
        </button>
      )}
    </aside>
  );
}

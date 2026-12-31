import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { LogOut, Menu, Moon, Sun, UserCircle, X } from "lucide-react";
import clsx from "clsx";
import { NAV } from "./nav";
import { useAuthStore } from "@/stores/authStore";
import { useThemeStore } from "@/stores/themeStore";
import { useIdleLogout } from "@/hooks/useIdleLogout";
import { authApi } from "@/api/auth";
import { useUnreadChats } from "@/features/support/chat";

function Brand() {
  return (
    <div className="flex items-center gap-2.5 px-2">
      <img src="/logo.png" alt="Logo Design Naikmarketing" className="h-9 w-9 rounded-full" />
      <div className="leading-tight">
        <p className="text-sm font-semibold text-text">Design Naikmarketing</p>
        <p className="text-[11px] text-text-dim">Panel Admin</p>
      </div>
    </div>
  );
}

function Nav({ onNavigate }) {
  const unread = useUnreadChats();
  return (
    <nav className="mt-6 flex flex-col gap-0.5">
      {NAV.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onNavigate}
          className={({ isActive }) =>
            clsx(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
              isActive ? "bg-accent-sm font-medium text-accent" : "text-text-mut hover:bg-bg-elev hover:text-text",
            )
          }
        >
          <Icon className="h-4 w-4" />
          {label}
          {to === "/support" && unread > 0 && (
            <span aria-label={`${unread} chat belum dibaca`} className="-my-0.5 ml-auto rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium tabular-nums text-white">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

export function AppLayout() {
  useIdleLogout();
  const [open, setOpen] = useState(false);
  const user = useAuthStore((s) => s.user);
  const clear = useAuthStore((s) => s.clear);
  const { theme, toggle } = useThemeStore();
  const navigate = useNavigate();

  const logout = async () => {
    await authApi.logout().catch(() => {});
    clear();
    navigate("/login", { replace: true });
  };

  return (
    <div className="flex min-h-full">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-border bg-bg-panel p-4 lg:flex">
        <Brand />
        <Nav />
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <aside className="relative h-full w-64 animate-slide-up border-r border-border bg-bg-panel p-4">
            <button type="button" onClick={() => setOpen(false)} className="absolute right-3 top-4 p-1 text-text-dim" aria-label="Tutup menu">
              <X className="h-5 w-5" />
            </button>
            <Brand />
            <Nav onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-bg/80 px-4 backdrop-blur lg:px-8">
          <button type="button" onClick={() => setOpen(true)} className="rounded-lg p-2 text-text-mut hover:bg-bg-elev lg:hidden" aria-label="Buka menu">
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex-1" />
          <button type="button" onClick={toggle} className="rounded-lg p-2 text-text-mut hover:bg-bg-elev hover:text-text" aria-label="Ganti tema">
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <NavLink to="/account" className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-text-mut hover:bg-bg-elev hover:text-text">
            <UserCircle className="h-5 w-5" />
            <span className="hidden max-w-[180px] truncate sm:inline">{user?.name ?? "Admin"}</span>
          </NavLink>
          <button type="button" onClick={logout} className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-text-mut hover:bg-bg-elev hover:text-bad">
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

import { NavLink, Outlet } from "react-router-dom";
import clsx from "clsx";
import { PageHeader } from "@/components/ui/PageHeader";

const TABS = [
  ["general", "Umum"],
  ["payment", "Pembayaran"],
  ["ai", "AI"],
  ["email", "Email"],
];

export function SettingsLayout() {
  return (
    <>
      <PageHeader title="Pengaturan" description="Brand, pembayaran, AI, dan email aplikasi." />
      <nav aria-label="Grup pengaturan" className="mb-6 flex gap-1 overflow-x-auto border-b border-border">
        {TABS.map(([to, label]) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              clsx(
                "whitespace-nowrap border-b-2 px-4 py-2 text-sm transition-colors",
                isActive ? "border-accent font-medium text-accent" : "border-transparent text-text-mut hover:text-text",
              )
            }
          >
            {label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </>
  );
}

import { NavLink } from "react-router-dom";
import clsx from "clsx";

// Tab antar halaman. tabs: [to, label, end?]
export function TabNav({ label, tabs }) {
  return (
    <nav aria-label={label} className="mb-6 flex gap-1 overflow-x-auto border-b border-border">
      {tabs.map(([to, text, end]) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            clsx(
              "whitespace-nowrap border-b-2 px-4 py-2 text-sm transition-colors",
              isActive ? "border-accent font-medium text-accent" : "border-transparent text-text-mut hover:text-text",
            )
          }
        >
          {text}
        </NavLink>
      ))}
    </nav>
  );
}

import { useEffect, useState } from "react";
import { Zap } from "lucide-react";
import SafeImage from "../primitives/SafeImage.jsx";
import { CONFIG, brandParts } from "../../config.js";
import ThemeToggle from "../../components/ThemeToggle.jsx";

import { useAuth } from "../../context/AuthContext.jsx";

const NAV_LINKS = [
  { href: "#fitur", label: "Fitur" },
  { href: "#cara", label: "Cara Kerja" },
  { href: "/showcase", label: "Showcase" },
  { href: "#harga", label: "Harga" },
  { href: "#faq", label: "FAQ" },
];

/** Di halaman showcase, anchor landing harus menyeberang dulu ke "/". */
function resolveHref(href, offLanding) {
  if (!offLanding || !href.startsWith("#")) return href;
  return `/${href}`;
}

export default function LandingNav() {
  const [scrolled, setScrolled] = useState(false);
  const offLanding =
    typeof window !== "undefined" &&
    window.location.pathname.startsWith("/showcase");

  const { isAuthenticated } = useAuth();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
        scrolled
          ? "bg-white dark:bg-[var(--bg-panel)] border-b border-slate-200 dark:border-[var(--border)] shadow-sm"
          : "bg-transparent border-b border-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <a
          href={offLanding ? "/" : "#top"}
          className="flex items-center gap-2.5 group"
        >
          <span className="relative inline-flex w-10 h-10 items-center justify-center shadow-[0_0_24px_rgba(var(--accent-rgb),0.45)] rounded-xl bg-white dark:bg-[var(--bg-deep)]">
            <SafeImage
              src={CONFIG.logoUrl}
              alt={CONFIG.brandName}
              className="w-full h-full object-contain p-1"
              fallback={
                <span className="w-full h-full bg-[var(--accent)] flex items-center justify-center text-white font-black rounded-xl">
                  <Zap className="w-4.5 h-4.5" strokeWidth={2.5} />
                </span>
              }
            />
            <span className="ping-ring rounded-xl" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-base font-bold text-slate-900 dark:text-[var(--text)]">
              {brandParts().lead && <>{brandParts().lead} </>}
              <span className="text-[var(--accent)]">
                {brandParts().accent}
              </span>
            </span>
            <span className="text-[8px] font-mono uppercase tracking-[0.18em] text-slate-500 dark:text-[var(--text-dim)]">
              instant design studio
            </span>
          </span>
        </a>

        <nav className="hidden md:flex items-center gap-1">
          {NAV_LINKS.map((l) => (
            <a
              key={l.href}
              href={resolveHref(l.href, offLanding)}
              className="px-3 py-1.5 text-sm font-medium text-slate-600 dark:text-[var(--text-muted)] hover:text-[var(--accent)] dark:hover:text-[var(--accent)] transition-colors rounded-md"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3 md:gap-4">
          <ThemeToggle />
          <a href="/app" className="btn-cta !py-2 !px-4 !text-xs sm:!text-sm">
            {isAuthenticated ? "Dashboard" : "Login Studio"}
          </a>
        </div>
      </div>
    </header>
  );
}

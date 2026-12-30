import { useEffect, useLayoutEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff, Headset, Loader2, Lock, Mail } from "lucide-react";
import { CONFIG, brandParts } from "../../config.js";

// Gaya "Atelier Editorial", terang permanen: warnanya literal (paper/ink/cobalt
// di tailwind.config.js), jadi sama walau studio bertema gelap.
const PAPER = "#F7F5F0";

const TABS = [
  { to: "/login", label: "Masuk", load: () => import("./LoginPage.jsx") },
  { to: "/register", label: "Daftar", load: () => import("./RegisterPage.jsx") },
];

// Diisi selama transisi Masuk/Daftar, dipanggil begitu halaman barunya terpasang.
let pageShown = null;

const RINGS = "pointer-events-none absolute hidden rounded-full bg-cobalt/10 shadow-[0_0_0_70px_rgba(29,78,216,0.06),0_0_0_150px_rgba(29,78,216,0.035)] md:block";

export default function AuthLayout({ title, accent, desc, children }) {
  const [logoOk, setLogoOk] = useState(true);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const brand = brandParts();
  const tabbed = TABS.some((tab) => tab.to === pathname);

  // Kunci html/body ke warna kertas supaya tidak ada sisa gelap saat overscroll.
  useEffect(() => {
    const targets = [document.documentElement, document.body];
    const previous = targets.map((el) => el.style.backgroundColor);
    targets.forEach((el) => (el.style.backgroundColor = PAPER));
    return () => targets.forEach((el, i) => (el.style.backgroundColor = previous[i]));
  }, []);

  useLayoutEffect(() => {
    pageShown?.();
    pageShown = null;
  }, [pathname]);

  // Browser tanpa View Transitions berpindah biasa lewat <Link>.
  const switchTab = async (event, { to, load }) => {
    if (to === pathname || !document.startViewTransition || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    // Layar dibekukan selama transisi, jadi halamannya harus sudah terunduh.
    await load().catch(() => {});
    document.startViewTransition(() => new Promise((resolve) => {
      pageShown = resolve;
      navigate(to);
    }));
  };

  return (
    <div className="relative flex min-h-screen overflow-clip bg-paper font-jakarta text-ink antialiased md:items-center md:justify-center md:p-10">
      <div aria-hidden="true" className={`${RINGS} -left-40 -top-40 h-[440px] w-[440px]`} />
      <div aria-hidden="true" className={`${RINGS} -bottom-48 -right-32 h-[400px] w-[400px]`} />

      <div className="relative grid w-full bg-paper-elevated md:min-h-[650px] md:max-w-[1080px] md:grid-cols-[55fr_45fr]">
        <header className="absolute inset-x-0 top-0 z-10 flex p-5 md:px-8">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[8px] bg-ink">
              {logoOk ? (
                <img src={CONFIG.logoUrl} alt="" className="h-full w-full object-cover" onError={() => setLogoOk(false)} />
              ) : (
                <span className="font-display text-sm font-bold text-paper">{CONFIG.brandName.charAt(0)}</span>
              )}
            </div>
            <span className="whitespace-nowrap text-sm font-semibold tracking-tight text-ink">
              {brand.lead && <>{brand.lead} </>}
              <span className="text-cobalt">{brand.accent}</span>
            </span>
          </Link>
        </header>

        <main className="flex flex-col justify-center px-6 pb-24 pt-28 sm:px-8 md:pb-12">
          <section className="mx-auto flex w-full max-w-sm flex-col gap-8">
            {tabbed ? (
              <>
                <h1 className="sr-only">{title} {accent}</h1>
                <nav aria-label="Masuk atau daftar" className="grid grid-cols-2 gap-8 [view-transition-name:auth-tabs]">
                  {TABS.map((tab) => (
                    <Link
                      key={tab.to}
                      to={tab.to}
                      onClick={(event) => switchTab(event, tab)}
                      aria-current={tab.to === pathname ? "page" : undefined}
                      className={`relative border-b-2 border-hairline pb-3 text-center font-display text-xl font-bold ${tab.to === pathname ? "text-cobalt" : "text-ink-muted hover:text-ink"}`}
                    >
                      {tab.label}
                      {tab.to === pathname && (
                        <span aria-hidden="true" className="absolute inset-x-0 -bottom-0.5 h-0.5 bg-cobalt [view-transition-name:auth-underline]" />
                      )}
                    </Link>
                  ))}
                </nav>
              </>
            ) : (
              <div className="flex flex-col gap-3">
                <h1 className="font-display text-3xl font-bold tracking-tight text-ink">
                  {title} {accent}
                </h1>
                {desc && <p className="text-sm leading-relaxed text-ink">{desc}</p>}
              </div>
            )}
            <div className="[view-transition-name:auth-form]">{children}</div>
          </section>
        </main>

        <aside aria-hidden="true" className="relative hidden overflow-hidden md:block">
          <PosterArt />
        </aside>
      </div>

      {CONFIG.instagramUrl && (
        <a
          href={CONFIG.instagramUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Hubungi customer service"
          title="Hubungi customer service"
          className="fixed bottom-5 right-5 z-20 flex h-12 w-12 items-center justify-center rounded-full bg-cobalt text-paper hover:bg-cobalt-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
        >
          <Headset aria-hidden="true" className="h-6 w-6" />
        </a>
      )}
    </div>
  );
}

const POSTERS = [
  { src: "/landing/ads-categories/cat-05.jpg", place: "right-[5%] top-[17%] w-[43%] rotate-[8deg]" },
  { src: "/landing/ads-1x1/ig-01.jpg", place: "bottom-[13%] left-[6%] w-[46%] -rotate-[8deg]" },
  { src: "/landing/ads-typography/typo-02.jpg", place: "left-[27%] top-[27%] w-[45%] -rotate-2" },
];

function PosterArt() {
  return (
    <>
      <svg viewBox="0 0 457 573" preserveAspectRatio="xMinYMid slice" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id="auth-blue" x1="0" x2="1">
            <stop offset="0" stopColor="#C7D7FD" />
            <stop offset="0.65" stopColor="#7DA2F8" />
          </linearGradient>
        </defs>
        <circle cx="347" cy="287" r="347" fill="#EFF4FF" />
        <circle cx="387" cy="287" r="317" fill="#DDE7FE" />
        <circle cx="467" cy="287" r="287" fill="url(#auth-blue)" />
      </svg>
      {POSTERS.map(({ src, place }) => (
        <img key={src} src={src} alt="" loading="lazy" className={`absolute rounded-md border-4 border-white ${place}`} />
      ))}
    </>
  );
}

const FIELD_ICONS = { email: Mail, password: Lock };

export function AuthField({ id, label, type = "text", icon: Icon = FIELD_ICONS[type], error, registration, ...rest }) {
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="sr-only">{label}</label>
      <div className="relative flex items-center">
        <Icon aria-hidden="true" className="pointer-events-none absolute left-5 h-[18px] w-[18px] text-cobalt" />
        <input
          id={id}
          type={isPassword && visible ? "text" : type}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`w-full rounded-full border bg-paper-elevated py-3 pl-12 pr-5 text-sm text-ink placeholder:text-ink-muted focus:border-cobalt focus:outline-none disabled:opacity-60 ${isPassword ? "!pr-12" : ""} ${error ? "border-red-600" : "border-hairline"}`}
          placeholder={label}
          {...rest}
          {...registration}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Sembunyikan password" : "Tampilkan password"}
            className="absolute right-5 text-ink-muted hover:text-ink"
          >
            {visible ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
          </button>
        )}
      </div>
      {error && <p id={`${id}-error`} className="pl-5 text-xs font-medium text-red-700">{error.message}</p>}
    </div>
  );
}

export function AuthAlert({ tone = "error", children }) {
  const ok = tone === "success";
  const Icon = ok ? CheckCircle2 : AlertCircle;
  return (
    <div
      role={ok ? "status" : "alert"}
      className={`flex items-start gap-2.5 rounded-[8px] border px-4 py-3 text-sm font-medium ${ok ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-red-300/70 bg-red-50 text-red-700"}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}

const BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-full bg-cobalt px-7 py-3 text-sm font-semibold text-paper transition-colors hover:bg-cobalt-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2 focus-visible:ring-offset-paper disabled:cursor-not-allowed disabled:opacity-60";

export function AuthSubmit({ pending, children }) {
  return (
    <button type="submit" disabled={pending} className={BUTTON}>
      {children}
      {pending ? <Loader2 className="h-[18px] w-[18px] animate-spin" /> : <ArrowRight className="h-[18px] w-[18px]" />}
    </button>
  );
}

export function AuthLink({ button = false, ...props }) {
  return (
    <Link
      className={button ? BUTTON : "text-sm font-semibold text-cobalt underline-offset-4 hover:underline"}
      {...props}
    />
  );
}

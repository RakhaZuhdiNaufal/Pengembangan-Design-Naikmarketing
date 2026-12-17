import { useState, useEffect } from "react";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { CONFIG, brandParts } from "../config.js";

// Halaman login studio — gaya "Atelier Editorial".
// Terang permanen: warnanya literal (paper/ink/cobalt di tailwind.config.js),
// bukan var tema, jadi tampilannya sama walau studio sedang bertema gelap.
const PAPER = "#F7F5F0";

export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [logoOk, setLogoOk] = useState(true);

  // html/body ikut tema (bisa gelap). Kunci ke warna kertas selama halaman ini terbuka
  // supaya tidak ada sisa gelap di tepi layar saat scroll/overscroll.
  useEffect(() => {
    const root = document.documentElement;
    const prevRoot = root.style.backgroundColor;
    const prevBody = document.body.style.backgroundColor;
    root.style.backgroundColor = PAPER;
    document.body.style.backgroundColor = PAPER;
    return () => {
      root.style.backgroundColor = prevRoot;
      document.body.style.backgroundColor = prevBody;
    };
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const r = await login(email, password);
      if (!r.ok) setError(r.error);
    } catch (e) {
      setError("Terjadi kesalahan: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  const brand = brandParts();
  const inputClass =
    "w-full rounded-[8px] border border-hairline bg-paper-elevated px-4 py-3 text-sm text-ink transition-colors placeholder:text-ink-muted/60 focus:border-ink focus:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60";

  return (
    <div className="min-h-screen grid grid-cols-1 md:grid-cols-12 bg-paper font-jakarta text-ink antialiased">
      {/* Kolom kiri: masthead, form, footer */}
      <main className="flex flex-col justify-between gap-12 p-8 md:col-span-7 md:p-14">
        <header className="flex items-center justify-between gap-4 border-b border-hairline pb-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[8px] bg-ink">
              {logoOk ? (
                <img
                  src={CONFIG.logoUrl}
                  alt=""
                  className="h-full w-full object-cover"
                  onError={() => setLogoOk(false)}
                />
              ) : (
                <span className="font-display text-sm font-bold text-paper">
                  {CONFIG.brandName?.charAt(0) || "D"}
                </span>
              )}
            </div>
            <span className="text-base font-semibold tracking-tight text-ink">
              {brand.lead && <>{brand.lead} </>}
              <span className="text-cobalt">{brand.accent}</span>
            </span>
          </div>
          <span className="text-right text-xs font-medium uppercase tracking-wide text-ink-muted">
            {CONFIG.tagline} • Live
          </span>
        </header>

        {/* Tanpa my-auto: induknya sudah justify-between, dan dua-duanya sekaligus
            membuat halaman lebih tinggi dari layar. */}
        <section className="mx-auto flex w-full max-w-md flex-col gap-10 md:mx-0">
          <div className="flex flex-col gap-3">
            <h1 className="font-display text-4xl font-bold tracking-tight text-ink">
              Masuk ke <span className="text-cobalt">Studio</span>
            </h1>
            <p className="text-base leading-relaxed text-ink-muted">
              Gunakan kredensial yang didaftarkan saat order untuk mengakses
              workspace {CONFIG.brandName}.
            </p>
          </div>

          <form onSubmit={submit} className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <label
                htmlFor="login-email"
                className="text-xs font-semibold uppercase tracking-wider text-ink-muted"
              >
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoFocus
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@perusahaan.com"
                disabled={loading}
                className={inputClass}
              />
            </div>

            <div className="flex flex-col gap-2">
              <label
                htmlFor="login-password"
                className="text-xs font-semibold uppercase tracking-wider text-ink-muted"
              >
                Password
              </label>
              <div className="relative flex items-center">
                <input
                  id="login-password"
                  type={showPwd ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  disabled={loading}
                  className={inputClass + " pr-11"}
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(!showPwd)}
                  aria-label={showPwd ? "Sembunyikan password" : "Tampilkan password"}
                  className="absolute right-3 text-ink-muted transition-colors hover:text-ink"
                  tabIndex={-1}
                >
                  {showPwd ? (
                    <EyeOff className="h-[18px] w-[18px]" />
                  ) : (
                    <Eye className="h-[18px] w-[18px]" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-[8px] border border-red-300/70 bg-red-50 px-4 py-3"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                <p className="text-sm font-medium text-red-700">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !email || !password}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-[8px] bg-ink px-6 py-3.5 text-sm font-semibold text-paper transition-colors hover:bg-cobalt focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2 focus-visible:ring-offset-paper disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-ink"
            >
              {loading ? (
                <>
                  <Loader2 className="h-[18px] w-[18px] animate-spin" />
                  <span>Memverifikasi...</span>
                </>
              ) : (
                <>
                  <span>Masuk ke Studio</span>
                  <ArrowRight className="h-[18px] w-[18px]" />
                </>
              )}
            </button>
          </form>
        </section>

        <footer className="flex items-center justify-between gap-4 border-t border-hairline pt-6 text-xs text-ink-muted">
          <span>
            © {new Date().getFullYear()} {CONFIG.brandName}
          </span>
          {CONFIG.instagramUrl && (
            <a
              href={CONFIG.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-ink transition-colors hover:text-cobalt"
            >
              Butuh bantuan? Hubungi Support
            </a>
          )}
        </footer>
      </main>

      {/* Kolom kanan: contoh hasil desain.
          Disembunyikan di bawah 768px: di sana ia hanya jadi panel tinggi di bawah
          formulir yang harus di-scroll dulu, bukan bagian dari tampilan login. */}
      <aside className="hidden p-4 md:col-span-5 md:flex md:p-6">
        <div className="relative min-h-[420px] w-full flex-1 overflow-hidden rounded-2xl border border-hairline bg-paper-muted">
          {/* absolute: gambar mengisi panel. Kalau ikut alur normal, h-full jatuh ke
              tinggi asli gambar (9:16) dan malah menentukan tinggi halaman. */}
          <img
            src="/landing/ads-9x16/vert-04.jpg"
            alt="Contoh hasil desain yang dibuat dengan Design Naikmarketing"
            className="absolute inset-0 h-full w-full object-cover"
            loading="lazy"
          />
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 bg-gradient-to-t from-ink/85 via-ink/35 to-transparent p-6 text-paper">
            <span className="font-display text-xl font-semibold tracking-tight">
              {CONFIG.tagline}
            </span>
            <p className="text-sm text-paper/85">
              Workspace desain visual siap pakai untuk tim marketing Anda.
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
}

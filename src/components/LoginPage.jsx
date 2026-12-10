import { useState } from "react";
import {
  Mail,
  Lock,
  LogIn,
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { CONFIG, brandParts } from "../config.js";
import ThemeToggle from "./ThemeToggle.jsx";

export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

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

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 relative font-sans">
      <div className="absolute top-6 right-6 z-10">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-[400px] z-10">
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-20 h-20 bg-transparent dark:bg-transparent shadow-sm rounded-2xl flex items-center justify-center mb-5 border border-slate-200 dark:border-[var(--border)]">
            <img
              src={CONFIG.logoUrl}
              alt={CONFIG.brandName}
              className="w-full h-full object-contain"
              onError={(e) => {
                e.currentTarget.style.display = "none";
                const parent = e.currentTarget.parentElement;
                if (parent && !parent.querySelector(".logo-fallback")) {
                  const fb = document.createElement("span");
                  fb.className =
                    "logo-fallback w-full h-full bg-[var(--accent)] flex items-center justify-center text-white font-bold text-xl rounded-xl";
                  fb.textContent = CONFIG.brandName?.charAt(0) || "D";
                  parent.appendChild(fb);
                }
              }}
            />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[var(--text)] flex items-center justify-center gap-2">
            {brandParts().lead && <span>{brandParts().lead}</span>}
            <span className="text-[var(--accent)]">{brandParts().accent}</span>
            <span className="text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent)] ml-1">
              LIVE
            </span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-[var(--text-muted)] mt-2">
            {CONFIG.tagline}
          </p>
        </div>

        <div className="bg-white dark:bg-[var(--bg-panel)] rounded-2xl shadow-sm border border-slate-200 dark:border-[var(--border)] overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100 dark:border-[var(--border)]">
            <h2 className="text-base font-semibold text-slate-900 dark:text-[var(--text)]">
              Masuk ke Studio
            </h2>
            <p className="text-sm text-slate-500 dark:text-[var(--text-muted)] mt-1">
              Gunakan kredensial yang didaftarkan saat order.
            </p>
          </div>

          <form onSubmit={submit} className="p-6 space-y-5">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700 dark:text-[var(--text)]">
                Email Address
              </label>
              <div className="relative group">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-[var(--accent)] transition-colors z-10" />
                <input
                  type="email"
                  required
                  autoFocus
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@perusahaan.com"
                  disabled={loading}
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 dark:bg-[var(--bg-deep)] border border-slate-200 dark:border-[var(--border)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all duration-200 text-slate-900 dark:text-[var(--text)] placeholder:text-slate-400 dark:placeholder:text-[var(--text-dim)] disabled:opacity-60 disabled:cursor-not-allowed"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-slate-700 dark:text-[var(--text)]">
                  Password
                </label>
              </div>
              <div className="relative group">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-[var(--accent)] transition-colors z-10" />
                <input
                  type={showPwd ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  disabled={loading}
                  className="w-full pl-10 pr-10 py-2.5 text-sm bg-slate-50 dark:bg-[var(--bg-deep)] border border-slate-200 dark:border-[var(--border)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all duration-200 text-slate-900 dark:text-[var(--text)] placeholder:text-slate-400 dark:placeholder:text-[var(--text-dim)] disabled:opacity-60 disabled:cursor-not-allowed"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(!showPwd)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-[var(--text)] transition-colors p-1"
                  tabIndex="-1"
                >
                  {showPwd ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-xl p-3 flex items-start gap-2.5 animate-in fade-in duration-200">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600 dark:text-red-400" />
                <p className="text-sm text-red-600 dark:text-red-400 font-medium">
                  {error}
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !email || !password}
              className="w-full py-2.5 px-4 mt-2 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-semibold text-sm rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--accent-soft)] dark:focus:ring-offset-[var(--bg-panel)] transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memverifikasi...</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>Masuk ke Studio</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

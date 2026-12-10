import { useRef, useState } from "react";
import {
  X,
  Sun,
  Moon,
  Trash2,
  Download,
  Upload,
  Database,
  Shield,
  Info,
  User,
  LogOut,
  Lock,
} from "lucide-react";
import { useTheme } from "../context/ThemeContext.jsx";
import { useHistory } from "../context/HistoryContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { CONFIG } from "../config.js";

export default function SettingsModal({ open, onClose }) {
  const { theme, setTheme } = useTheme();
  const { entries, clear, replaceAll } = useHistory();
  const { session, logout } = useAuth();
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [msg, setMsg] = useState("");
  const [msgType, setMsgType] = useState("info");
  const fileRef = useRef(null);

  const [isChangingPwd, setIsChangingPwd] = useState(false);
  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmNewPwd, setConfirmNewPwd] = useState("");
  const [pwdError, setPwdError] = useState("");
  const [pwdLoading, setPwdLoading] = useState(false);

  if (!open) return null;

  let storageSize = "—";
  try {
    const k1 = localStorage.getItem("dnm_history_v1") || "";
    const k2 = localStorage.getItem("dnm_theme") || "";
    const bytes = (k1.length + k2.length) * 2;
    storageSize =
      bytes < 1024
        ? `${bytes} B`
        : bytes < 1024 * 1024
          ? `${(bytes / 1024).toFixed(1)} KB`
          : `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  } catch {}

  const flash = (m, type = "info") => {
    setMsg(m);
    setMsgType(type);
    setTimeout(() => {
      setMsg("");
      setMsgType("info");
    }, 3000);
  };

  const exportHistory = () => {
    const blob = new Blob([JSON.stringify(entries, null, 2)], {
      type: "application/json",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `design-naikmarketing-history-${Date.now()}.json`;
    a.click();
    flash("Riwayat berhasil di-export", "success");
  };

  const importHistory = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!Array.isArray(data)) throw new Error("Format tidak valid");
        const n = replaceAll(data);
        flash(`Import ${n} entri sukses`, "success");
      } catch (err) {
        flash("Gagal import: " + err.message, "error");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdError("");

    if (newPwd.length < 8) {
      setPwdError("Password baru minimal harus 8 karakter.");
      return;
    }

    if (newPwd !== confirmNewPwd) {
      setPwdError("Konfirmasi password baru tidak cocok.");
      return;
    }

    setPwdLoading(true);

    try {
      const token = localStorage.getItem("access_token");
      const LARAVEL_API = import.meta.env?.VITE_API_URL;

      if (!LARAVEL_API) {
        throw new Error("Konfigurasi API URL tidak ditemukan.");
      }

      const baseUrl = LARAVEL_API.endsWith("/api")
        ? LARAVEL_API
        : `${LARAVEL_API}/api`;

      const res = await fetch(`${baseUrl}/change-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          current_password: currentPwd,
          new_password: newPwd,
          new_password_confirmation: confirmNewPwd,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Gagal mengubah password.");
      }

      flash("Password berhasil diperbarui secara aman", "success");
      setIsChangingPwd(false);
      setCurrentPwd("");
      setNewPwd("");
      setConfirmNewPwd("");
    } catch (err) {
      setPwdError(err.message || "Terjadi kesalahan koneksi ke server.");
    }
    {
      setPwdLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[55] bg-black/70 backdrop-blur-sm flex items-center justify-center px-4 py-6 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="surface shadow-panel w-full max-w-lg max-h-[90vh] overflow-y-auto animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-border flex items-center justify-between sticky top-0 bg-bg-panel z-10">
          <h2 className="text-base font-semibold">Pengaturan</h2>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-md hover:bg-bg-elev flex items-center justify-center text-text-mut"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <Group icon={User} label="Akun">
          <div className="space-y-2 text-xs">
            <Row label="Email login">
              <span className="text-text mono">{session?.email || "—"}</span>
            </Row>
          </div>

          <div className="flex flex-wrap gap-2 mt-3">
            {!confirmLogout && (
              <button
                onClick={() => setConfirmLogout(true)}
                className="btn-ghost text-xs text-red-400 hover:text-red-300 hover:border-red-500/40"
              >
                <LogOut className="w-3.5 h-3.5" /> Logout
              </button>
            )}

            {!isChangingPwd && !confirmLogout && (
              <button
                onClick={() => {
                  setIsChangingPwd(true);
                  setPwdError("");
                }}
                className="btn-ghost text-xs"
              >
                <Lock className="w-3.5 h-3.5" /> Ubah Password
              </button>
            )}
          </div>

          {confirmLogout && (
            <div className="surface-elev p-3 mt-3 flex flex-col gap-2 rounded-md">
              <div className="text-xs text-text">
                Logout sekarang? Kamu harus login ulang dengan email + password.
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setConfirmLogout(false)}
                  className="btn-ghost text-xs flex-1"
                >
                  Batal
                </button>
                <button
                  onClick={() => {
                    logout();
                    onClose && onClose();
                  }}
                  className="btn-primary text-xs flex-1 !bg-red-500 hover:!bg-red-600"
                >
                  Logout
                </button>
              </div>
            </div>
          )}

          {isChangingPwd && !confirmLogout && (
            <form
              onSubmit={handleChangePassword}
              className="surface-elev p-4 mt-4 flex flex-col gap-3 rounded-lg border border-border"
            >
              <h4 className="text-xs font-semibold text-text">
                Form Ubah Password
              </h4>

              {pwdError && (
                <div className="text-[11px] text-red-400 bg-red-500/10 p-2.5 rounded border border-red-500/20">
                  {pwdError}
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[11px] text-text-mut block">
                  Password Saat Ini
                </label>
                <input
                  type="password"
                  required
                  value={currentPwd}
                  onChange={(e) => setCurrentPwd(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded border border-border bg-bg-panel text-text focus:outline-none focus:border-accent"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-text-mut block">
                  Password Baru
                </label>
                <input
                  type="password"
                  required
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded border border-border bg-bg-panel text-text focus:outline-none focus:border-accent"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-text-mut block">
                  Konfirmasi Password Baru
                </label>
                <input
                  type="password"
                  required
                  value={confirmNewPwd}
                  onChange={(e) => setConfirmNewPwd(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded border border-border bg-bg-panel text-text focus:outline-none focus:border-accent"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  disabled={pwdLoading}
                  onClick={() => {
                    setIsChangingPwd(false);
                    setCurrentPwd("");
                    setNewPwd("");
                    setConfirmNewPwd("");
                    setPwdError("");
                  }}
                  className="btn-ghost text-xs flex-1"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={pwdLoading}
                  className="btn-primary text-xs flex-1"
                >
                  {pwdLoading ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          )}
        </Group>

        <Group icon={Sun} label="Tampilan">
          <div className="grid grid-cols-2 gap-2">
            <ThemeChoice
              active={theme === "dark"}
              onClick={() => setTheme("dark")}
              icon={Moon}
              label="Dark Mode"
            />
            <ThemeChoice
              active={theme === "light"}
              onClick={() => setTheme("light")}
              icon={Sun}
              label="Light Mode"
            />
          </div>
          <p className="text-[11px] text-text-mut mt-2">
            Pilihan tema otomatis disimpan di browser kamu.
          </p>
        </Group>

        <Group icon={Database} label="Data & Privasi">
          <div className="space-y-2 text-xs">
            <Row label="Data tersimpan">
              <span className="mono text-text">
                {entries.length} prompt · {storageSize}
              </span>
            </Row>
            <Row label="Lokasi data">
              <span className="text-text">Browser ini saja (localStorage)</span>
            </Row>
            <Row label="Backend / cloud sync">
              <span className="text-text-mut">Tidak ada — fully local</span>
            </Row>
          </div>
          <p className="text-[11px] text-text-mut mt-3">
            Semua data (riwayat prompt + preferensi tema) tersimpan{" "}
            <strong>hanya di device ini</strong>. Tidak dikirim ke server, tidak
            tersinkron antar-device. Hapus cache browser = hapus data.
          </p>

          <div className="flex flex-wrap gap-2 mt-3">
            <button
              onClick={exportHistory}
              className="btn-ghost text-xs"
              disabled={entries.length === 0}
            >
              <Download className="w-3.5 h-3.5" /> Export Riwayat
            </button>
            <button
              onClick={() => fileRef.current?.click()}
              className="btn-ghost text-xs"
            >
              <Upload className="w-3.5 h-3.5" /> Import Riwayat
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={importHistory}
            />
          </div>
        </Group>

        <Group icon={Trash2} label="Reset">
          {!confirmClear ? (
            <button
              onClick={() => setConfirmClear(true)}
              className="btn-ghost text-xs text-red-400 hover:text-red-300 hover:border-red-500/40"
              disabled={entries.length === 0}
            >
              <Trash2 className="w-3.5 h-3.5" /> Hapus Semua Riwayat
            </button>
          ) : (
            <div className="surface-elev p-3 flex flex-col gap-2">
              <div className="text-xs text-text">
                Yakin hapus {entries.length} riwayat? Tindakan ini permanen.
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setConfirmClear(false)}
                  className="btn-ghost text-xs flex-1"
                >
                  Batal
                </button>
                <button
                  onClick={() => {
                    clear();
                    setConfirmClear(false);
                    flash("Riwayat dihapus", "info");
                  }}
                  className="btn-primary text-xs flex-1 !bg-red-500 hover:!bg-red-600"
                >
                  Hapus
                </button>
              </div>
            </div>
          )}
        </Group>

        <Group icon={Info} label="Tentang">
          <div className="space-y-1.5 text-xs text-text-mut">
            <Row label="App">{CONFIG.brandName}</Row>
            <Row label="Versi">v2.1.0</Row>
          </div>
        </Group>

        {msg && (
          <div
            className={`sticky bottom-0 px-5 py-3 border-t text-xs text-center mono transition-colors duration-200 z-[20] ${
              msgType === "success"
                ? "bg-green-500/10 border-green-500/20 text-green-400"
                : msgType === "error"
                  ? "bg-red-500/10 border-red-500/20 text-red-400"
                  : "bg-accent-sm border-border text-accent"
            }`}
          >
            {msg}
          </div>
        )}
      </div>
    </div>
  );
}

function Group({ icon: Icon, label, children }) {
  return (
    <section className="px-5 py-4 border-b border-border last:border-b-0">
      <div className="flex items-center gap-2 mb-3">
        <Icon className="w-4 h-4 text-accent" />
        <h3 className="text-xs font-semibold uppercase tracking-widest mono text-text">
          {label}
        </h3>
      </div>
      {children}
    </section>
  );
}

function ThemeChoice({ active, onClick, icon: Icon, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-active={active}
      className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border transition ${
        active
          ? "bg-accent-sm border-accent text-accent"
          : "border-border text-text-mut hover:border-border-strong hover:text-text"
      }`}
    >
      <Icon className="w-4 h-4" />
      <span className="text-sm font-medium">{label}</span>
    </button>
  );
}

function Row({ label, children }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-text-mut">{label}</span>
      <span className="text-right">{children}</span>
    </div>
  );
}

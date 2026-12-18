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
  SlidersHorizontal,
  AtSign,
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
    } finally {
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
          <div className="flex items-center gap-2 min-w-0">
            <SlidersHorizontal className="w-[18px] h-[18px] text-accent shrink-0" />
            <h2 className="text-lg font-bold font-headline tracking-tight">
              Pengaturan
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup pengaturan"
            className="w-9 h-9 rounded-full bg-bg-elev hover:bg-bg text-text-mut hover:text-text flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Latar sedikit lebih gelap dari kartu supaya tiap kelompok berdiri
            sendiri, bukan satu daftar panjang yang menyambung. */}
        <div className="bg-bg px-5 py-5 flex flex-col gap-5">
          <Group icon={User} label="Akun">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-accent-sm text-accent flex items-center justify-center shrink-0">
                <AtSign className="w-5 h-5" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[11px] text-text-mut">Email login</span>
                <span className="mono text-[13px] text-text break-all">
                  {session?.email || "—"}
                </span>
              </div>
            </div>

            {!confirmLogout && !isChangingPwd && (
              <div className="grid grid-cols-2 gap-2 mt-4">
                <GhostBtn
                  onClick={() => setConfirmLogout(true)}
                  icon={LogOut}
                  danger
                >
                  Logout
                </GhostBtn>
                <GhostBtn
                  onClick={() => {
                    setIsChangingPwd(true);
                    setPwdError("");
                  }}
                  icon={Lock}
                >
                  Ubah Password
                </GhostBtn>
              </div>
            )}

            {confirmLogout && (
              <div className="bg-bg-elev border border-border rounded-lg p-3 mt-4 flex flex-col gap-2.5">
                <div className="text-xs text-text leading-relaxed">
                  Logout sekarang? Kamu harus login ulang dengan email +
                  password.
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <GhostBtn onClick={() => setConfirmLogout(false)}>
                    Batal
                  </GhostBtn>
                  <DangerBtn
                    onClick={() => {
                      logout();
                      onClose && onClose();
                    }}
                  >
                    Logout
                  </DangerBtn>
                </div>
              </div>
            )}

            {isChangingPwd && !confirmLogout && (
              <form
                onSubmit={handleChangePassword}
                className="bg-bg-elev border border-border rounded-lg p-4 mt-4 flex flex-col gap-3"
              >
                <h4 className="text-xs font-semibold text-text">
                  Ubah Password
                </h4>

                {pwdError && (
                  <div className="text-[11px] text-red-500 bg-red-500/10 p-2.5 rounded-lg border border-red-500/20">
                    {pwdError}
                  </div>
                )}

                <PwdField
                  label="Password Saat Ini"
                  value={currentPwd}
                  onChange={setCurrentPwd}
                />
                <PwdField
                  label="Password Baru"
                  value={newPwd}
                  onChange={setNewPwd}
                />
                <PwdField
                  label="Konfirmasi Password Baru"
                  value={confirmNewPwd}
                  onChange={setConfirmNewPwd}
                />

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <GhostBtn
                    type="button"
                    disabled={pwdLoading}
                    onClick={() => {
                      setIsChangingPwd(false);
                      setCurrentPwd("");
                      setNewPwd("");
                      setConfirmNewPwd("");
                      setPwdError("");
                    }}
                  >
                    Batal
                  </GhostBtn>
                  <button
                    type="submit"
                    disabled={pwdLoading}
                    className="inline-flex items-center justify-center px-3 py-2.5 rounded-lg bg-accent text-[var(--accent-on)] text-[13px] font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    {pwdLoading ? "Menyimpan…" : "Simpan"}
                  </button>
                </div>
              </form>
            )}
          </Group>

          <Group icon={Sun} label="Tampilan">
            {/* Segmented pill: dua pilihan yang saling meniadakan, jadi
                bentuknya satu kendali, bukan dua tombol terpisah. */}
            <div
              role="radiogroup"
              aria-label="Pilih tema tampilan"
              className="bg-bg-elev rounded-full p-1 grid grid-cols-2 gap-1"
            >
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
            <p className="text-[11px] text-text-mut mt-3">
              Pilihan tema otomatis disimpan di browser kamu.
            </p>
          </Group>

          <Group icon={Database} label="Data & Privasi">
            <div className="divide-y divide-border text-xs">
              <Row label="Data tersimpan">
                <span className="mono tabular-nums">
                  {entries.length} prompt · {storageSize}
                </span>
              </Row>
              <Row label="Lokasi data">
                <span className="mono text-[11px]">
                  Browser ini saja (localStorage)
                </span>
              </Row>
              <Row label="Sinkron antar-device">
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-accent-sm text-accent text-[11px] font-semibold">
                  Tidak ada
                </span>
              </Row>
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-bg-elev border border-border mt-3">
              <Shield className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <p className="text-[11px] text-text-mut leading-relaxed">
                Riwayat prompt dan preferensi tema tersimpan{" "}
                <strong className="font-semibold text-text">
                  hanya di device ini
                </strong>
                . Tidak dikirim ke server, tidak tersinkron antar-device. Hapus
                cache browser = hapus data.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 mt-3">
              <GhostBtn
                onClick={exportHistory}
                icon={Download}
                disabled={entries.length === 0}
              >
                Export Riwayat
              </GhostBtn>
              <GhostBtn onClick={() => fileRef.current?.click()} icon={Upload}>
                Import Riwayat
              </GhostBtn>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={importHistory}
              />
            </div>
          </Group>

          <Group icon={Trash2} label="Reset" tone="danger">
            {!confirmClear ? (
              <>
                <p className="text-[11px] text-text-mut leading-relaxed mb-3">
                  Menghapus seluruh riwayat prompt yang tersimpan di browser ini
                  secara permanen.
                </p>
                <DangerBtn
                  block
                  soft
                  icon={Trash2}
                  onClick={() => setConfirmClear(true)}
                  disabled={entries.length === 0}
                >
                  Hapus Semua Riwayat
                </DangerBtn>
              </>
            ) : (
              <div className="flex flex-col gap-2.5">
                <div className="text-xs text-text leading-relaxed">
                  Yakin hapus {entries.length} riwayat? Tindakan ini permanen.
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <GhostBtn onClick={() => setConfirmClear(false)}>
                    Batal
                  </GhostBtn>
                  <DangerBtn
                    onClick={() => {
                      clear();
                      setConfirmClear(false);
                      flash("Riwayat dihapus", "info");
                    }}
                  >
                    Hapus
                  </DangerBtn>
                </div>
              </div>
            )}
          </Group>

          <Group icon={Info} label="Tentang">
            <div className="divide-y divide-border text-xs">
              <Row label="App">
                <span className="font-semibold">{CONFIG.brandName}</span>
              </Row>
              <Row label="Versi">
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-bg-elev text-text-mut mono text-[11px] tabular-nums">
                  v2.1.0
                </span>
              </Row>
            </div>
          </Group>
        </div>

        {msg && (
          <div
            className={`sticky bottom-0 px-5 py-3 border-t text-xs text-center mono transition-colors duration-200 z-[20] ${
              msgType === "success"
                ? "bg-green-500/10 border-green-500/20 text-green-500"
                : msgType === "error"
                  ? "bg-red-500/10 border-red-500/20 text-red-500"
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

function Group({ icon: Icon, label, tone = "accent", children }) {
  const bahaya = tone === "danger";
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center gap-1.5 px-1">
        <Icon
          className={`w-3.5 h-3.5 shrink-0 ${bahaya ? "text-red-500" : "text-accent"}`}
        />
        <h3
          className={`text-[10px] font-bold uppercase tracking-widest mono ${bahaya ? "text-red-500" : "text-accent"}`}
        >
          {label}
        </h3>
      </div>
      <div
        className={`bg-bg-panel border rounded-xl p-4 shadow-sm ${bahaya ? "border-red-500/30" : "border-border"}`}
      >
        {children}
      </div>
    </section>
  );
}

function ThemeChoice({ active, onClick, icon: Icon, label }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2 px-3 py-2 rounded-full text-[13px] font-semibold transition-all ${
        active
          ? "bg-bg-panel text-accent border border-accent/25 shadow-sm"
          : "text-text-mut hover:text-text border border-transparent"
      }`}
    >
      <Icon className="w-4 h-4" />
      {label}
    </button>
  );
}

function GhostBtn({
  icon: Icon,
  children,
  danger = false,
  type = "button",
  ...rest
}) {
  return (
    <button
      type={type}
      {...rest}
      className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-bg-panel border text-[13px] font-semibold transition-colors disabled:opacity-40 disabled:pointer-events-none ${
        danger
          ? "border-border text-red-500 hover:bg-red-500/10 hover:border-red-500/40"
          : "border-border text-text hover:bg-bg-elev"
      }`}
    >
      {Icon && <Icon className="w-4 h-4 shrink-0" />}
      {children}
    </button>
  );
}

function DangerBtn({
  icon: Icon,
  children,
  block = false,
  soft = false,
  ...rest
}) {
  return (
    <button
      type="button"
      {...rest}
      className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-[13px] font-semibold transition-colors disabled:opacity-40 disabled:pointer-events-none ${
        block ? "w-full" : ""
      } ${
        soft
          ? "bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500 hover:text-white"
          : "bg-red-500 text-white hover:bg-red-600"
      }`}
    >
      {Icon && <Icon className="w-4 h-4 shrink-0" />}
      {children}
    </button>
  );
}

function PwdField({ label, value, onChange }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[11px] text-text-mut">{label}</label>
      <input
        type="password"
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-bg-panel text-text focus:outline-none focus:border-accent"
      />
    </div>
  );
}

function Row({ label, children }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
      <span className="text-text-mut shrink-0">{label}</span>
      <span className="text-right text-text min-w-0">{children}</span>
    </div>
  );
}

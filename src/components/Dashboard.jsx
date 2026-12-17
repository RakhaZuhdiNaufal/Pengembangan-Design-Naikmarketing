import { useMemo } from "react";
import {
  Clock,
  LayoutGrid,
  Sparkles,
  TrendingUp,
  Wand2,
  ArrowRight,
  FileText,
} from "lucide-react";
import { MODES, AFFILIATE_MODES } from "./Sidebar.jsx";
import { useHistory } from "../context/HistoryContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const ALL_MODES = [...MODES, ...AFFILIATE_MODES];
const LABEL_OF = Object.fromEntries(ALL_MODES.map((m) => [m.id, m.label]));
const ICON_OF = Object.fromEntries(ALL_MODES.map((m) => [m.id, m.icon]));

const HARI = 24 * 60 * 60 * 1000;

function salam(jam) {
  if (jam < 11) return "Selamat pagi";
  if (jam < 15) return "Selamat siang";
  if (jam < 19) return "Selamat sore";
  return "Selamat malam";
}

// Waktu relatif singkat. Dipakai di daftar riwayat supaya pengguna langsung
// tahu seberapa baru sebuah prompt tanpa membaca tanggal lengkap.
function sejak(ts) {
  const d = Date.now() - ts;
  if (d < 60_000) return "baru saja";
  const menit = Math.floor(d / 60_000);
  if (menit < 60) return `${menit} menit lalu`;
  const jam = Math.floor(menit / 60);
  if (jam < 24) return `${jam} jam lalu`;
  const hari = Math.floor(jam / 24);
  if (hari < 7) return `${hari} hari lalu`;
  return new Date(ts).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
  });
}

function StatCard({ icon: Icon, label, value, sub }) {
  return (
    <div className="bg-bg-panel border border-border rounded-lg p-4 flex flex-col gap-2 min-w-0">
      <div className="flex items-center gap-2 text-text-dim">
        <Icon className="w-3.5 h-3.5 shrink-0" />
        <span className="mono text-[10px] uppercase tracking-widest truncate">
          {label}
        </span>
      </div>
      <div className="text-2xl font-bold text-text font-headline leading-none">
        {value}
      </div>
      {sub && <div className="text-[11px] text-text-mut truncate">{sub}</div>}
    </div>
  );
}

export default function Dashboard({ onPick, onRestore }) {
  const { entries } = useHistory();
  const { session, expiresInDays } = useAuth();

  const stat = useMemo(() => {
    const now = Date.now();
    const mingguIni = entries.filter((e) => now - e.ts < 7 * HARI).length;

    // Mode yang paling sering dipakai, untuk ditawarkan sebagai jalan pintas.
    const hitung = {};
    for (const e of entries) hitung[e.mode] = (hitung[e.mode] || 0) + 1;
    const top = Object.entries(hitung).sort((a, b) => b[1] - a[1])[0];

    return {
      total: entries.length,
      mingguIni,
      favoritId: top ? top[0] : null,
      favoritJumlah: top ? top[1] : 0,
    };
  }, [entries]);

  const terbaru = entries.slice(0, 5);
  const jam = new Date().getHours();
  const nama = (session?.email || "").split("@")[0] || "kamu";

  return (
    <div className="max-w-5xl">
      {/* Sapaan */}
      <div className="mb-6 border-b border-border pb-5">
        <h1 className="text-3xl font-bold text-text tracking-tight font-headline">
          {salam(jam)}, {nama}
        </h1>
        <p className="text-sm text-text-mut mt-2 leading-relaxed max-w-prose">
          Pilih jenis konten yang mau dibuat, atau lanjutkan dari prompt
          terakhirmu. Sesi login aktif {expiresInDays} hari lagi.
        </p>
      </div>

      {/* Ringkasan angka */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
        <StatCard
          icon={FileText}
          label="Total prompt"
          value={stat.total}
          sub={stat.total === 0 ? "Belum ada" : "Tersimpan di perangkat ini"}
        />
        <StatCard
          icon={TrendingUp}
          label="7 hari terakhir"
          value={stat.mingguIni}
          sub={stat.mingguIni === 0 ? "Belum ada minggu ini" : "Prompt dibuat"}
        />
        <StatCard
          icon={Sparkles}
          label="Paling sering"
          value={stat.favoritId ? LABEL_OF[stat.favoritId] || "—" : "—"}
          sub={stat.favoritId ? `${stat.favoritJumlah}x dipakai` : "Belum ada"}
        />
        <StatCard
          icon={LayoutGrid}
          label="Mode tersedia"
          value={ALL_MODES.length}
          sub={`${MODES.length} utama · ${AFFILIATE_MODES.length} affiliate`}
        />
      </div>

      {/* Lanjutkan dari riwayat */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-3">
          <Clock className="w-4 h-4 text-text-dim shrink-0" />
          <h2 className="text-sm font-bold text-text font-headline">
            Lanjutkan
          </h2>
        </div>

        {terbaru.length === 0 ? (
          <div className="bg-bg-panel border border-border border-dashed rounded-lg p-6 text-center">
            <p className="text-sm text-text-mut">
              Belum ada prompt yang dibuat.
            </p>
            <p className="text-[12px] text-text-dim mt-1">
              Mulai dari salah satu mode di bawah.
            </p>
          </div>
        ) : (
          <div className="bg-bg-panel border border-border rounded-lg divide-y divide-border overflow-hidden">
            {terbaru.map((e) => {
              const Icon = ICON_OF[e.mode] || FileText;
              return (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => onRestore(e)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-bg-elev transition-colors group"
                >
                  <span className="w-9 h-9 rounded-lg bg-bg-elev border border-border flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-accent" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-semibold text-text truncate">
                      {e.label}
                    </span>
                    <span className="block text-[11px] text-text-dim truncate">
                      {LABEL_OF[e.mode] || e.mode} · {sejak(e.ts)}
                    </span>
                  </span>
                  <ArrowRight className="w-4 h-4 text-text-dim shrink-0 group-hover:text-accent transition-colors" />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Pilih mode */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Wand2 className="w-4 h-4 text-text-dim shrink-0" />
          <h2 className="text-sm font-bold text-text font-headline">
            Mulai buat
          </h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
          {ALL_MODES.map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onPick(m.id)}
                className="bg-bg-panel border border-border rounded-lg p-4 text-left hover:border-accent hover:shadow-md transition-all group min-w-0"
              >
                <span className="w-10 h-10 rounded-lg bg-accent-sm flex items-center justify-center mb-3">
                  <Icon className="w-5 h-5 text-accent" />
                </span>
                <span className="block text-sm font-semibold text-text truncate">
                  {m.label}
                </span>
                <span className="block text-[11px] text-text-dim mt-0.5 truncate">
                  {m.desc || "Buat prompt siap pakai"}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

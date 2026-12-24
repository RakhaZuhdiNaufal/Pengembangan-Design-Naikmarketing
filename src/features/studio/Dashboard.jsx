import {
  ArrowRight,
  ArrowUpRight,
  Clock,
  FileText,
  Lock,
  Maximize2,
  Sparkles,
  Wand2,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { getGenerations } from "../../api/studio.js";
import { QueryView } from "../../components/feedback.jsx";
import { useHistory } from "../../hooks/useHistory.js";
import { usePlanAccess } from "../../hooks/usePlanAccess.js";
import { useQuota } from "../../hooks/useQuota.js";
import { number } from "../../lib/format.js";
import { GenerationGrid } from "../generations/GalleryPage.jsx";
import DashboardCarousel from "./DashboardCarousel.jsx";
import { AFFILIATE_MODES, ICON_OF, LABEL_OF, MODES } from "./data/services.js";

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

// Warna pastel tetap di kedua tema, jadi teksnya selalu gelap.
function StatCard({ to, color, label, value, unit }) {
  return (
    <Link
      to={to}
      className={`${color} text-[#16181d] rounded-2xl p-4 min-h-[132px] min-w-0 flex flex-col justify-between gap-4 hover:-translate-y-0.5 transition-all`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[15px] font-semibold leading-tight">{label}</span>
        <Maximize2 className="w-4 h-4 mt-0.5 shrink-0" />
      </div>
      <div className="flex-1 flex flex-wrap items-baseline justify-center content-center gap-x-2 gap-y-1">
        <span className="text-[26px] xl:text-[32px] 2xl:text-4xl font-bold font-headline leading-none">{value}</span>
        {unit && <span className="text-base xl:text-lg font-semibold leading-none">{unit}</span>}
      </div>
    </Link>
  );
}

// Grup kartu mode. Dipakai dua kali: menu utama dan affiliate.
function ModeGrid({ items, onPick, accessOf }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
      {items.map((m) => {
        const Icon = m.icon;
        const access = accessOf(m.id);
        return (
          <button
            key={m.id}
            type="button"
            onClick={() => onPick(m.id)}
            className="group/kartu relative bg-bg-panel border border-border rounded-lg p-4 pr-9 text-left hover:border-accent hover:shadow-lg hover:-translate-y-0.5 transition-all min-w-0"
          >
            {/* Kotak ikon ikut terisi warna aksen saat disorot, jadi kartu
                terasa bisa ditekan tanpa perlu tombol tambahan. */}
            <span className="w-10 h-10 rounded-lg bg-accent-sm group-hover/kartu:bg-accent flex items-center justify-center mb-3 transition-colors">
              <Icon className="w-5 h-5 text-accent group-hover/kartu:text-accent-on transition-colors" />
            </span>
            <span className="block text-sm font-semibold text-text leading-snug">
              {m.label}
            </span>
            <span className="block text-[11px] text-text-dim mt-1 leading-snug">
              {access === "inactive" ? "Sedang nonaktif" : m.desc}
            </span>
            {access === "locked" ? (
              <Lock className="absolute top-4 right-3 w-4 h-4 text-text-dim" aria-label="Terkunci" />
            ) : (
              <ArrowUpRight className="absolute top-4 right-3 w-4 h-4 text-text-dim opacity-0 group-hover/kartu:opacity-100 group-hover/kartu:text-accent transition-all" />
            )}
          </button>
        );
      })}
    </div>
  );
}

export default function Dashboard({ onPick, onRestore }) {
  const { query: history, entries, total } = useHistory();
  const { plan, accessOf, missing } = usePlanAccess();
  const usage = useQuota();
  const quota = usage.data;
  const latestQuery = useQuery({
    queryKey: ["generations", "latest"],
    queryFn: () => getGenerations({ page: 1, limit: 4, sort: "-created_at", status: "succeeded" }),
  });

  const latest = latestQuery.data;
  const failed = [missing, usage, latestQuery].find((q) => q?.isError);
  const terbaru = entries.slice(0, 5);

  return (
    <div>
      {/* Sapaan dihapus atas permintaan: carousel langsung jadi pembuka. */}

      {/* Sorotan mode, langsung di bawah sapaan: pengguna baru melihat
          contoh konkret sebelum daftar angka dan grid yang lebih padat. */}
      <DashboardCarousel onPick={onPick} />

      {failed && <div className="mb-5"><QueryView query={failed} /></div>}

      {/* Ringkasan angka */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
        <StatCard to="/app/billing" color="bg-[#d9f3a3]" label="Plan aktif" value={plan?.name ?? "—"} />
        <StatCard to="/app/gallery" color="bg-[#97d8cf]" label="Sisa gambar" value={quota ? number(quota.images_left) : "—"} unit="Gambar" />
        <StatCard to="/app/billing" color="bg-[#f2b3b8]" label="Sisa token" value={quota ? number(quota.tokens_left) : "—"} />
        <StatCard to="/app/history" color="bg-[#cdc6f7]" label="Total prompt" value={total == null ? "—" : number(total)} unit="Prompt" />
      </div>

      {latest?.items.length > 0 && (
        <div className="mb-8">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-bold text-text font-headline">Hasil terbaru</h2>
            <Link to="/app/gallery" className="text-[12px] font-semibold text-accent">Lihat semua</Link>
          </div>
          <GenerationGrid items={latest.items} />
        </div>
      )}

      {/* Lanjutkan dari riwayat */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-3">
          <Clock className="w-4 h-4 text-text-dim shrink-0" />
          <h2 className="text-sm font-bold text-text font-headline">
            Lanjutkan
          </h2>
        </div>

        <QueryView query={history} isEmpty={() => terbaru.length === 0} empty={
          <div className="bg-bg-panel border border-border border-dashed rounded-lg p-6 text-center">
            <p className="text-sm text-text-mut">
              Belum ada prompt yang dibuat.
            </p>
            <p className="text-[12px] text-text-dim mt-1">
              Mulai dari salah satu mode di bawah.
            </p>
          </div>
        }>
          {() => (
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
        </QueryView>
      </div>

      {/* Pilih mode */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Wand2 className="w-4 h-4 text-text-dim shrink-0" />
          <h2 className="text-sm font-bold text-text font-headline">
            Mulai buat
          </h2>
        </div>
        <ModeGrid items={MODES} onPick={onPick} accessOf={accessOf} />

        {/* Affiliate dipisah, bukan dilebur ke dalam satu grid 12 kartu:
            alatnya memang kelompok lain, dan sidebar pun memisahkannya. */}
        <div className="flex items-center gap-2 mt-7 mb-3">
          <Sparkles className="w-4 h-4 text-text-dim shrink-0" />
          <h2 className="text-sm font-bold text-text font-headline">
            Affiliate Studio
          </h2>
          <span className="mono text-[10px] uppercase tracking-widest text-text-dim">
            {AFFILIATE_MODES.length} tools
          </span>
        </div>
        <ModeGrid items={AFFILIATE_MODES} onPick={onPick} accessOf={accessOf} />
      </div>
    </div>
  );
}

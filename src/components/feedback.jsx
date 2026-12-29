import { AlertCircle, Inbox, Loader2 } from "lucide-react";

export function FullPageLoading() {
  return (
    <div role="status" aria-label="Memuat" className="min-h-screen flex items-center justify-center bg-bg">
      <Loader2 className="w-8 h-8 animate-spin text-accent" />
    </div>
  );
}

export function Loading() {
  return (
    <div role="status" aria-label="Memuat" className="flex justify-center py-16">
      <Loader2 className="w-6 h-6 animate-spin text-accent" />
    </div>
  );
}

export function EmptyState({ title, children }) {
  return (
    <div className="bg-bg-panel border border-dashed border-border rounded-lg px-6 py-12 flex flex-col items-center gap-3 text-center">
      <Inbox className="w-6 h-6 text-text-dim" />
      <p className="text-sm font-semibold text-text">{title}</p>
      {children && <div className="text-[13px] text-text-mut">{children}</div>}
    </div>
  );
}

export function ErrorText({ children }) {
  if (!children) return null;
  return (
    <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-[13px] text-red-600 dark:text-red-400">
      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

// Tiga keadaan wajib setiap halaman data: memuat, gagal, kosong.
export function QueryView({ query, isEmpty, empty, children }) {
  if (query.isPending) return <Loading />;
  if (query.isError)
    return (
      <div className="flex flex-col items-start gap-3">
        <ErrorText>{query.error.message}</ErrorText>
        <button type="button" onClick={() => query.refetch()} className="btn-ghost">Coba lagi</button>
      </div>
    );
  if (isEmpty?.(query.data)) return empty;
  return children(query.data);
}

export function Page({ title, desc, actions, children }) {
  return (
    <div className="max-w-5xl">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-text font-headline tracking-tight">{title}</h1>
          {desc && <p className="text-sm text-text-mut mt-1.5">{desc}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export function Card({ title, children, className = "" }) {
  return (
    <section className={`bg-bg-panel border border-border rounded-lg p-5 ${className}`}>
      {title && <h2 className="text-sm font-bold text-text font-headline mb-4">{title}</h2>}
      {children}
    </section>
  );
}

export function Pager({ meta, onPage }) {
  if (!meta || meta.total_pages <= 1) return null;
  return (
    <nav aria-label="Halaman" className="flex items-center justify-center gap-3 mt-5 text-[13px] text-text-mut">
      <button type="button" className="btn-ghost disabled:opacity-40" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>
        Sebelumnya
      </button>
      {meta.page} / {meta.total_pages}
      <button type="button" className="btn-ghost disabled:opacity-40" disabled={meta.page >= meta.total_pages} onClick={() => onPage(meta.page + 1)}>
        Berikutnya
      </button>
    </nav>
  );
}

const TONE = {
  good: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  wait: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  bad: "bg-red-500/10 text-red-700 dark:text-red-400",
  idle: "bg-bg-elev text-text-mut",
};
const STATUS = {
  active: ["Aktif", "good"],
  inactive: ["Belum verifikasi", "wait"],
  suspended: ["Diblokir", "bad"],
  grace: ["Masa tenggang", "wait"],
  expired: ["Berakhir", "bad"],
  paid: ["Lunas", "good"],
  pending: ["Menunggu", "wait"],
  failed: ["Gagal", "bad"],
  cancelled: ["Dibatalkan", "idle"],
  refunded: ["Dikembalikan", "idle"],
  queued: ["Antre", "wait"],
  processing: ["Diproses", "wait"],
  succeeded: ["Selesai", "good"],
  rejected: ["Ditolak", "bad"],
};

export function StatusBadge({ status }) {
  const [label, tone] = STATUS[status] ?? [status, "idle"];
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${TONE[tone]}`}>
      {label}
    </span>
  );
}

import { useEffect, useRef, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { FileText, Loader2 } from "lucide-react";
import { getGenerations } from "../../api/studio.js";
import { EmptyState, Page, QueryView, StatusBadge } from "../../components/feedback.jsx";
import { dateTime } from "../../lib/format.js";
import { ALL_MODES, LABEL_OF } from "../studio/data/services.js";

const STATUSES = { succeeded: "Selesai", processing: "Diproses", queued: "Antre", failed: "Gagal", rejected: "Ditolak", cancelled: "Dibatalkan" };
const TYPES = { image: "Gambar", image_edit: "Edit foto", text: "Teks" };

// Tanggal dari <input type="date"> adalah waktu lokal; API memakai UTC.
const startOfDay = (day) => new Date(`${day}T00:00:00`).toISOString();
const endOfDay = (day) => new Date(`${day}T23:59:59.999`).toISOString();

function Filter({ label, ...props }) {
  const Tag = props.type ? "input" : "select";
  return (
    <label className="flex flex-col gap-1 text-[11px] font-semibold text-text-mut">
      {label}
      <Tag className="input !w-auto !py-2 text-xs" {...props} />
    </label>
  );
}

const options = (map) => [
  <option key="" value="">Semua</option>,
  ...Object.entries(map).map(([id, text]) => <option key={id} value={id}>{text}</option>),
];

export default function GalleryPage() {
  const [filter, setFilter] = useState({ service: "", type: "", status: "", from: "", to: "" });
  const set = (key) => (e) => setFilter((f) => ({ ...f, [key]: e.target.value }));
  const sentinel = useRef(null);

  const query = useInfiniteQuery({
    queryKey: ["generations", "list", filter],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      getGenerations({
        page: pageParam,
        limit: 12,
        sort: "-created_at",
        service: filter.service || undefined,
        type: filter.type || undefined,
        status: filter.status || undefined,
        from: filter.from ? startOfDay(filter.from) : undefined,
        to: filter.to ? endOfDay(filter.to) : undefined,
      }),
    getNextPageParam: ({ meta }) => (meta.page < meta.total_pages ? meta.page + 1 : undefined),
  });
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;

  useEffect(() => {
    if (!hasNextPage || isFetchingNextPage || !sentinel.current) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && fetchNextPage(), { rootMargin: "300px" });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <Page title="Galeri" desc="Semua gambar dan teks yang pernah kamu buat dengan AI.">
      <div className="flex flex-wrap gap-3 mb-6">
        <Filter label="Layanan" value={filter.service} onChange={set("service")}>{options(LABEL_OF)}</Filter>
        <Filter label="Tipe" value={filter.type} onChange={set("type")}>{options(TYPES)}</Filter>
        <Filter label="Status" value={filter.status} onChange={set("status")}>{options(STATUSES)}</Filter>
        <Filter label="Dari" type="date" value={filter.from} max={filter.to} onChange={set("from")} />
        <Filter label="Sampai" type="date" value={filter.to} min={filter.from} onChange={set("to")} />
      </div>

      <QueryView
        query={query}
        isEmpty={(d) => d.pages[0].items.length === 0}
        empty={
          <EmptyState title="Belum ada hasil">
            <Link to={`/app/studio/${ALL_MODES[0].id}`} className="text-accent underline">Buat desain pertama</Link>
          </EmptyState>
        }
      >
        {(data) => (
          <GenerationGrid items={data.pages.flatMap((p) => p.items)} />
        )}
      </QueryView>

      {hasNextPage && (
        <div ref={sentinel} className="flex justify-center py-6">
          <button type="button" onClick={() => fetchNextPage()} disabled={isFetchingNextPage} className="btn-ghost">
            {isFetchingNextPage && <Loader2 className="w-4 h-4 animate-spin" />} Muat lagi
          </button>
        </div>
      )}
    </Page>
  );
}

export function GenerationGrid({ items }) {
  return (
    <ul className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
      {items.map((g) => {
        const [first] = g.assets;
        return (
          <li key={g.id}>
            <Link to={`/app/gallery/${g.id}`} className="block bg-bg-panel border border-border rounded-lg overflow-hidden hover:border-accent transition-colors">
              <div className="aspect-square bg-bg-elev flex items-center justify-center overflow-hidden">
                {first?.url ? (
                  <img src={first.url} alt={`Hasil ${LABEL_OF[g.service]}`} loading="lazy" className="w-full h-full object-cover" />
                ) : first ? (
                  <p className="p-3 text-[11px] text-text-mut line-clamp-6 whitespace-pre-line">{first.text_content}</p>
                ) : (
                  <FileText className="w-6 h-6 text-text-dim" />
                )}
              </div>
              <div className="p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-text truncate">{LABEL_OF[g.service] ?? g.service}</span>
                  {g.status !== "succeeded" && <StatusBadge status={g.status} />}
                </div>
                <p className="text-[11px] text-text-dim">{dateTime(g.created_at)}</p>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

import { useDeferredValue, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useOutletContext } from "react-router-dom";
import { getHistories } from "../../api/studio.js";
import ConfirmButton from "../../components/ConfirmButton.jsx";
import CopyButton from "../../components/CopyButton.jsx";
import { EmptyState, Page, Pager, QueryView } from "../../components/feedback.jsx";
import { toEntry, useHistory } from "../../hooks/useHistory.js";
import { dateTime } from "../../lib/format.js";
import { LABEL_OF } from "./data/services.js";

export default function HistoryPage() {
  const { onRestore } = useOutletContext();
  const { remove, clear, deleting } = useHistory();
  const [filter, setFilter] = useState({ page: 1, service: "", search: "" });
  const search = useDeferredValue(filter.search);
  const query = useQuery({
    queryKey: ["histories", "list", filter.page, filter.service, search],
    queryFn: () =>
      getHistories({ page: filter.page, limit: 20, sort: "-created_at", service: filter.service || undefined, search: search || undefined }),
    placeholderData: keepPreviousData,
  });

  return (
    <Page
      title="Riwayat prompt"
      desc="Tersimpan di akunmu, jadi bisa dibuka dari perangkat mana pun."
      actions={<ConfirmButton onConfirm={clear} disabled={deleting} confirmLabel="Yakin hapus semua?">Hapus semua</ConfirmButton>}
    >
      <div className="flex flex-wrap gap-3 mb-5">
        <input type="search" aria-label="Cari riwayat" placeholder="Cari judul" className="input !w-60" value={filter.search} onChange={(e) => setFilter({ ...filter, page: 1, search: e.target.value })} />
        <select aria-label="Layanan" className="input !w-auto" value={filter.service} onChange={(e) => setFilter({ ...filter, page: 1, service: e.target.value })}>
          <option value="">Semua layanan</option>
          {Object.entries(LABEL_OF).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </div>
      <QueryView query={query} isEmpty={(d) => d.items.length === 0} empty={<EmptyState title="Tidak ada riwayat" />}>
        {({ items, meta }) => (
          <>
            <ul className="bg-bg-panel border border-border rounded-lg divide-y divide-border">
              {items.map(toEntry).map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="flex-1 min-w-[180px]">
                    <p className="text-sm font-semibold text-text truncate">{e.label}</p>
                    <p className="text-[11px] text-text-dim">{LABEL_OF[e.mode] ?? e.mode} · {dateTime(e.ts)}</p>
                  </div>
                  <button type="button" onClick={() => onRestore(e)} className="btn-primary !py-1.5 !px-3 text-xs">Pulihkan</button>
                  <CopyButton getText={() => e.prompt} label="Salin" />
                  <ConfirmButton onConfirm={() => remove(e.id)} disabled={deleting} aria-label={`Hapus ${e.label}`}>Hapus</ConfirmButton>
                </li>
              ))}
            </ul>
            <Pager meta={meta} onPage={(page) => setFilter({ ...filter, page })} />
          </>
        )}
      </QueryView>
    </Page>
  );
}

import { flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./Button";
import { EmptyState, ErrorState, LoadingState } from "./States";
import { errorMessage } from "@/api/client";

// Tabel dengan paginasi server. `total` boleh kosong (endpoint tanpa total), maka
// tombol berikutnya aktif selama baris yang diterima sama dengan perPage.
export function DataTable({ columns, data, query, page, perPage, total, onPageChange, onPerPageChange, emptyTitle, emptyDescription }) {
  const table = useReactTable({ data: data ?? [], columns, getCoreRowModel: getCoreRowModel() });

  if (query.isLoading) return <LoadingState />;
  if (query.isError) return <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />;
  if (!data?.length) return <EmptyState title={emptyTitle} description={emptyDescription} />;

  const pages = total != null ? Math.max(1, Math.ceil(total / perPage)) : null;
  const hasNext = pages != null ? page < pages : data.length === perPage;
  const from = (page - 1) * perPage + 1;
  const to = from + data.length - 1;

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id} className="border-b border-border">
                {hg.headers.map((h) => (
                  <th key={h.id} className="whitespace-nowrap px-4 py-2.5 text-xs font-medium text-text-dim" style={{ textAlign: h.column.columnDef.meta?.align }}>
                    {flexRender(h.column.columnDef.header, h.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className={query.isFetching ? "opacity-60 transition-opacity" : undefined}>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="border-b border-border last:border-0 hover:bg-bg-elev/50">
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="px-4 py-3 align-middle text-text" style={{ textAlign: cell.column.columnDef.meta?.align }}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {onPageChange && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-xs text-text-dim">
          <span>
            {from}–{to}
            {total != null && ` dari ${total}`}
          </span>
          <div className="flex items-center gap-2">
            {onPerPageChange && (
              <select
                value={perPage}
                onChange={(e) => onPerPageChange(Number(e.target.value))}
                className="h-8 rounded-md border border-border bg-bg-deep px-2 text-xs text-text"
                aria-label="Jumlah per halaman"
              >
                {[20, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n} / halaman
                  </option>
                ))}
              </select>
            )}
            <Button variant="secondary" size="sm" icon={ChevronLeft} disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Halaman sebelumnya" />
            <span className="tabular-nums">
              {page}
              {pages != null && ` / ${pages}`}
            </span>
            <Button variant="secondary" size="sm" icon={ChevronRight} disabled={!hasNext} onClick={() => onPageChange(page + 1)} aria-label="Halaman berikutnya" />
          </div>
        </div>
      )}
    </div>
  );
}

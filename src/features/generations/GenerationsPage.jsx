import { Link } from "react-router-dom";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { X } from "lucide-react";
import { adminApi } from "@/api/admin";
import { useListParams } from "@/hooks/useListParams";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { SearchInput } from "@/components/ui/SearchInput";
import { FilterTabs } from "@/components/ui/FilterTabs";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Field";
import { GENERATION_STATUS, GENERATION_TYPE, SERVICE } from "@/lib/labels";
import { num, dateTime } from "@/lib/format";

const STATUS_OPTIONS = [["", "Semua"], ...Object.entries(GENERATION_STATUS).map(([k, s]) => [k, s.label])];

const duration = (g) => (g.finished_at ? `${num(Math.max(0, Math.round((new Date(g.finished_at) - new Date(g.created_at)) / 1000)))} dtk` : "-");

const columns = [
  { header: "Waktu", accessorKey: "created_at", cell: (c) => <span className="whitespace-nowrap text-text-dim">{dateTime(c.getValue())}</span> },
  {
    header: "User",
    cell: ({ row: { original: g } }) => (
      <Link to={`/users/${g.user.id}`} className="group block min-w-[160px]">
        <p className="text-text group-hover:text-accent group-hover:underline">{g.user.name}</p>
        <p className="text-xs text-text-dim">{g.user.email}</p>
      </Link>
    ),
  },
  {
    header: "Layanan",
    cell: ({ row: { original: g } }) => (
      <div className="whitespace-nowrap">
        <p className="text-text">{SERVICE[g.service] ?? g.service}</p>
        <p className="text-xs text-text-dim">{GENERATION_TYPE[g.type] ?? g.type}</p>
      </div>
    ),
  },
  {
    header: "Status",
    cell: ({ row: { original: g } }) => (
      <div className="max-w-xs">
        <StatusBadge map={GENERATION_STATUS} value={g.status} />
        {g.error && <p className="mt-1 text-xs text-text-dim">{g.error}</p>}
      </div>
    ),
  },
  { header: "Hasil", accessorKey: "results", meta: { align: "right" }, cell: (c) => <span className="tabular-nums">{num(c.getValue())}</span> },
  { header: "Token", accessorKey: "total_tokens", meta: { align: "right" }, cell: (c) => <span className="tabular-nums">{num(c.getValue())}</span> },
  { header: "Durasi", id: "duration", meta: { align: "right" }, cell: ({ row }) => <span className="whitespace-nowrap tabular-nums text-text-mut">{duration(row.original)}</span> },
];

export function GenerationsPage() {
  const list = useListParams();
  const service = list.param("service");
  const userId = list.param("user_id");
  const params = { page: list.page, per_page: list.perPage, q: list.q, status: list.status, service, user_id: userId };
  const query = useQuery({
    queryKey: ["admin", "generations", params],
    queryFn: () => adminApi.generations(params),
    placeholderData: keepPreviousData,
  });
  const filtered = list.q || list.status || service || userId;

  return (
    <>
      <PageHeader title="Pemakaian AI" description="Semua permintaan generate. Prompt dan hasilnya milik user, jadi tidak ditampilkan." />
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <SearchInput value={list.search} onChange={list.setSearch} placeholder="Cari email..." />
          <Select aria-label="Filter layanan" className="!w-auto" value={service} onChange={(e) => list.setParam("service", e.target.value)}>
            <option value="">Semua layanan</option>
            {Object.entries(SERVICE).map(([slug, name]) => (
              <option key={slug} value={slug}>
                {name}
              </option>
            ))}
          </Select>
          {userId && (
            <Button size="sm" variant="secondary" icon={X} onClick={() => list.setParam("user_id", "")}>
              Hanya satu user
            </Button>
          )}
          <FilterTabs value={list.status} onChange={list.setStatus} options={STATUS_OPTIONS} />
        </div>
        <DataTable
          columns={columns}
          data={query.data?.data}
          query={query}
          page={list.page}
          perPage={list.perPage}
          total={query.data?.meta?.total}
          onPageChange={list.setPage}
          onPerPageChange={list.setPerPage}
          emptyTitle={filtered ? "Tidak ada generate yang cocok" : "Belum ada pemakaian AI"}
        />
      </Card>
    </>
  );
}

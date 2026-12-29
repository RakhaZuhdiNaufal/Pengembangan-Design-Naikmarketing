import { lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, CircleDollarSign, Images, ImagePlus, TriangleAlert, UserPlus, Users, Wallet } from "lucide-react";
import { adminApi } from "@/api/admin";
import { errorMessage } from "@/api/client";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { Card, CardHeader } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/States";
import { StatusBadge } from "@/components/ui/Badge";
import { ORDER_STATUS, SERVICE } from "@/lib/labels";
import { num, rupiah, dateTime } from "@/lib/format";
import { CHART_DAYS, fetchGenerations, fetchLatestOrders, fetchNewUsers, fetchRevenue } from "./summary";

const RevenueChart = lazy(() => import("./RevenueChart"));

const orderColumns = [
  {
    header: "Order",
    cell: ({ row: { original: o } }) => (
      <div className="whitespace-nowrap">
        <p className="text-text">{o.item}</p>
        <p className="font-mono text-xs text-text-dim">{o.code}</p>
      </div>
    ),
  },
  { header: "User", cell: ({ row }) => <span className="text-text-mut">{row.original.user?.email}</span> },
  { header: "Total", accessorKey: "total", meta: { align: "right" }, cell: (c) => <span className="tabular-nums">{rupiah(c.getValue())}</span> },
  { header: "Status", accessorKey: "status", cell: (c) => <StatusBadge map={ORDER_STATUS} value={c.getValue()} /> },
  { header: "Waktu", accessorKey: "created_at", cell: (c) => <span className="whitespace-nowrap text-text-dim">{dateTime(c.getValue())}</span> },
];

const failedColumns = [
  { header: "Layanan", accessorKey: "service", cell: (c) => <span className="whitespace-nowrap">{SERVICE[c.getValue()] ?? c.getValue()}</span> },
  { header: "User", cell: ({ row }) => <span className="text-text-mut">{row.original.user.email}</span> },
  { header: "Error", accessorKey: "error", cell: (c) => <span className="text-text-mut">{c.getValue() || "-"}</span> },
  { header: "Waktu", accessorKey: "created_at", cell: (c) => <span className="whitespace-nowrap text-text-dim">{dateTime(c.getValue())}</span> },
];

// Kartu dari query: tampilkan status muat/gagal, bukan angka 0 yang menyesatkan
function QueryStat({ query, value, hint, ...props }) {
  if (query.isLoading) return <StatCard {...props} value="…" />;
  if (query.isError) return <StatCard {...props} value="-" hint={`Gagal dimuat: ${errorMessage(query.error)}`} />;
  return <StatCard {...props} value={value(query.data)} hint={hint?.(query.data)} />;
}

// Batang horizontal per kategori. rows: [label, jumlah]
function BarListCard({ title, description, query, rows, unit, emptyTitle }) {
  const max = Math.max(1, ...rows.map(([, n]) => n));
  return (
    <Card>
      <CardHeader title={title} description={description} />
      {query.isLoading ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : rows.some(([, n]) => n > 0) ? (
        <ul className="space-y-3 px-5 py-4">
          {rows.map(([label, n]) => (
            <li key={label}>
              <div className="mb-1 flex justify-between gap-3 text-sm">
                <span className="text-text">{label}</span>
                <span className="tabular-nums text-text-mut">
                  {num(n)} {unit}
                </span>
              </div>
              <div className="h-2 rounded bg-bg-elev">
                <div className="h-2 rounded bg-accent" style={{ width: `${(n / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title={emptyTitle} />
      )}
    </Card>
  );
}

const partial = (d) => (d.complete ? undefined : "Dihitung dari sebagian order");

export function DashboardPage() {
  const stats = useQuery({ queryKey: ["admin", "stats"], queryFn: adminApi.stats });
  const newUsers = useQuery({ queryKey: ["admin", "users", "new"], queryFn: fetchNewUsers });
  const revenue = useQuery({ queryKey: ["admin", "orders", "revenue"], queryFn: fetchRevenue });
  const latest = useQuery({ queryKey: ["admin", "orders", "latest"], queryFn: () => fetchLatestOrders() });
  const plans = useQuery({ queryKey: ["admin", "plans"], queryFn: adminApi.plans });
  const usage = useQuery({ queryKey: ["admin", "generations", "summary"], queryFn: fetchGenerations });
  const failed = useQuery({
    queryKey: ["admin", "generations", "failed"],
    queryFn: () => adminApi.generations({ page: 1, per_page: 5, status: "failed" }),
  });

  return (
    <>
      <PageHeader title="Dashboard" description="Ringkasan user, langganan, pendapatan, dan pemakaian AI." />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <QueryStat label="Total user" icon={Users} query={stats} value={(d) => num(d.users)} hint={(d) => `${num(d.active_users)} akun aktif`} />
        <QueryStat
          label="User baru (30 hari)"
          icon={UserPlus}
          query={newUsers}
          value={(d) => num(d.last30) + (d.complete ? "" : "+")}
          hint={(d) => `${num(d.last7)} dalam 7 hari terakhir`}
        />
        <QueryStat
          label="Langganan aktif"
          icon={BadgeCheck}
          query={plans}
          value={(d) => num(d.data.filter((p) => p.slug !== "free").reduce((n, p) => n + p.subscribers, 0))}
          hint={() => "Pelanggan plan berbayar"}
        />
        <QueryStat label="Pendapatan bulan ini" icon={Wallet} query={revenue} value={(d) => rupiah(d.month)} hint={partial} />
        <QueryStat
          label="Gambar terpakai (30 hari)"
          icon={Images}
          query={usage}
          value={(d) => num(d.images) + (d.complete ? "" : "+")}
          hint={(d) => `${num(d.tokens)} token`}
        />
        <StatCard label="Estimasi biaya AI" icon={CircleDollarSign} value="-" hint="Menunggu harga token dari backend" />
        <QueryStat label="Generate hari ini" icon={ImagePlus} query={usage} value={(d) => num(d.today)} />
        <QueryStat
          label="Tingkat gagal generate"
          icon={TriangleAlert}
          query={usage}
          value={(d) => (d.finished ? `${num(Math.round((d.failed / d.finished) * 100))}%` : "-")}
          hint={(d) => (d.finished ? `${num(d.failed)} dari ${num(d.finished)} dalam 30 hari` : "Belum ada generate dalam 30 hari")}
        />
      </div>

      <Card className="mb-6">
        <CardHeader title="Pendapatan harian" description={`Order lunas dalam ${CHART_DAYS} hari terakhir, dalam rupiah.`} />
        {revenue.isLoading ? (
          <LoadingState />
        ) : revenue.isError ? (
          <ErrorState message={errorMessage(revenue.error)} onRetry={() => revenue.refetch()} />
        ) : revenue.data.days.some((d) => d.total > 0) ? (
          <div className="p-5">
            <Suspense fallback={<LoadingState />}>
              <RevenueChart days={revenue.data.days} />
            </Suspense>
          </div>
        ) : (
          <EmptyState title="Belum ada pendapatan" description={`Grafik muncul setelah ada order lunas dalam ${CHART_DAYS} hari terakhir.`} />
        )}
      </Card>

      <div className="mb-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <BarListCard
          title="Generate per layanan"
          description="Jumlah permintaan dalam 30 hari terakhir."
          query={usage}
          rows={(usage.data?.services ?? []).map(([slug, n]) => [SERVICE[slug] ?? slug, n])}
          unit="generate"
          emptyTitle="Belum ada generate"
        />
        <BarListCard
          title="Komposisi plan aktif"
          description="Jumlah user di setiap plan."
          query={plans}
          rows={(plans.data?.data ?? []).map((p) => [p.name, p.subscribers])}
          unit="user"
          emptyTitle="Belum ada langganan"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Transaksi terbaru"
            description="5 order terakhir dari semua status."
            action={
              <Link to="/orders" className="whitespace-nowrap text-xs font-medium text-accent hover:underline">
                Lihat semua
              </Link>
            }
          />
          <DataTable columns={orderColumns} data={latest.data} query={latest} emptyTitle="Belum ada transaksi" />
        </Card>
        <Card>
          <CardHeader
            title="Generate gagal terbaru"
            description="5 generate terakhir yang gagal."
            action={
              <Link to="/generations?status=failed" className="whitespace-nowrap text-xs font-medium text-accent hover:underline">
                Lihat semua
              </Link>
            }
          />
          <DataTable columns={failedColumns} data={failed.data?.data} query={failed} emptyTitle="Tidak ada generate yang gagal" />
        </Card>
      </div>
    </>
  );
}

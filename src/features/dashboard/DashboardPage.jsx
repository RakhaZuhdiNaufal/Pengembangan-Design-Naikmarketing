import { lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, CircleDollarSign, Images, ImagePlus, PlugZap, TriangleAlert, UserPlus, Users, Wallet } from "lucide-react";
import { adminApi } from "@/api/admin";
import { errorMessage } from "@/api/client";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { Card, CardHeader } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/States";
import { StatusBadge } from "@/components/ui/Badge";
import { ORDER_STATUS } from "@/lib/labels";
import { num, rupiah, dateTime } from "@/lib/format";
import { CHART_DAYS, fetchNewUsers, fetchRevenue } from "./summary";

const RevenueChart = lazy(() => import("./RevenueChart"));

const orderColumns = [
  { header: "Order", accessorKey: "order_code", cell: (c) => <span className="font-mono text-xs">{c.getValue()}</span> },
  { header: "User", cell: ({ row }) => <span className="text-text-mut">{row.original.user?.email}</span> },
  { header: "Total", accessorKey: "total", meta: { align: "right" }, cell: (c) => <span className="tabular-nums">{rupiah(c.getValue())}</span> },
  { header: "Status", accessorKey: "status", cell: (c) => <StatusBadge map={ORDER_STATUS} value={c.getValue()} /> },
  { header: "Waktu", accessorKey: "created_at", cell: (c) => <span className="whitespace-nowrap text-text-dim">{dateTime(c.getValue())}</span> },
];

// Kartu dari query: tampilkan status muat/gagal, bukan angka 0 yang menyesatkan
function QueryStat({ query, value, hint, ...props }) {
  if (query.isLoading) return <StatCard {...props} value="…" />;
  if (query.isError) return <StatCard {...props} value="-" hint={`Gagal dimuat: ${errorMessage(query.error)}`} />;
  return <StatCard {...props} value={value(query.data)} hint={hint?.(query.data)} />;
}

// Bagian dari spesifikasi yang endpoint adminnya belum ada di backend
const PendingStat = (props) => <StatCard {...props} value="-" hint="Menunggu data dari backend" />;

function PendingCard({ title, description, needs }) {
  return (
    <Card>
      <CardHeader title={title} description={description} />
      <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
        <PlugZap className="mb-3 h-7 w-7 text-text-dim" />
        <p className="text-sm font-medium text-text">Menunggu data dari backend</p>
        <p className="mt-1 max-w-xs text-xs text-text-dim">{needs}</p>
      </div>
    </Card>
  );
}

const partial = (d) => (d.complete ? undefined : "Dihitung dari 2.000 order terbaru");

export function DashboardPage() {
  const stats = useQuery({ queryKey: ["admin", "stats"], queryFn: adminApi.stats });
  const newUsers = useQuery({ queryKey: ["admin", "users", "new"], queryFn: fetchNewUsers });
  const revenue = useQuery({ queryKey: ["admin", "orders", "revenue"], queryFn: fetchRevenue });
  const latest = useQuery({
    queryKey: ["admin", "orders", { per_page: 5 }],
    queryFn: () => adminApi.orders({ page: 1, per_page: 5 }),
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
        <PendingStat label="Langganan aktif" icon={BadgeCheck} />
        <QueryStat label="Pendapatan bulan ini" icon={Wallet} query={revenue} value={(d) => rupiah(d.month)} hint={partial} />
        <PendingStat label="Gambar & token terpakai" icon={Images} />
        <PendingStat label="Estimasi biaya AI" icon={CircleDollarSign} />
        <PendingStat label="Generate hari ini" icon={ImagePlus} />
        <PendingStat label="Tingkat gagal generate" icon={TriangleAlert} />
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
        <PendingCard title="Generate per layanan" description="Layanan yang paling sering dipakai." needs="Fitur generate gambar belum tersedia di backend." />
        <PendingCard title="Komposisi plan aktif" description="Jumlah pelanggan di setiap plan." needs="Butuh endpoint admin untuk plan dan langganan." />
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
          <DataTable columns={orderColumns} data={latest.data?.data} query={latest} emptyTitle="Belum ada transaksi" />
        </Card>
        <PendingCard title="Generate gagal terbaru" description="5 generate terakhir yang gagal." needs="Fitur generate gambar belum tersedia di backend." />
      </div>
    </>
  );
}

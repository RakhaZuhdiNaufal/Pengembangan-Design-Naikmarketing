import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Users, UserCheck, Wallet, ShoppingCart, Clock } from "lucide-react";
import { adminApi } from "@/api/admin";
import { errorMessage } from "@/api/client";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { Card, CardHeader } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { ErrorState } from "@/components/ui/States";
import { StatusBadge } from "@/components/ui/Badge";
import { ORDER_STATUS } from "@/lib/labels";
import { num, rupiah, dateTime } from "@/lib/format";

const orderColumns = [
  { header: "Order", accessorKey: "order_code", cell: (c) => <span className="font-mono text-xs">{c.getValue()}</span> },
  { header: "User", cell: ({ row }) => <span className="text-text-mut">{row.original.user?.email}</span> },
  { header: "Total", accessorKey: "total", meta: { align: "right" }, cell: (c) => <span className="tabular-nums">{rupiah(c.getValue())}</span> },
  { header: "Status", accessorKey: "status", cell: (c) => <StatusBadge map={ORDER_STATUS} value={c.getValue()} /> },
  { header: "Waktu", accessorKey: "created_at", cell: (c) => <span className="whitespace-nowrap text-text-dim">{dateTime(c.getValue())}</span> },
];

function OrdersCard({ title, description, status, link }) {
  const query = useQuery({
    queryKey: ["admin", "orders", { per_page: 5, status }],
    queryFn: () => adminApi.orders({ page: 1, per_page: 5, status }),
  });
  return (
    <Card>
      <CardHeader
        title={title}
        description={description}
        action={
          <Link to={link} className="text-xs font-medium text-accent hover:underline">
            Lihat semua
          </Link>
        }
      />
      <DataTable columns={orderColumns} data={query.data?.data} query={query} emptyTitle="Belum ada transaksi" />
    </Card>
  );
}

export function DashboardPage() {
  const stats = useQuery({ queryKey: ["admin", "stats"], queryFn: adminApi.stats });
  const s = stats.data;
  const conversion = s?.users ? Math.round((s.active_users / s.users) * 100) : null;

  return (
    <>
      <PageHeader title="Dashboard" description="Ringkasan user, transaksi, dan pendapatan." />

      {stats.isError ? (
        <Card className="mb-6">
          <ErrorState message={errorMessage(stats.error)} onRetry={() => stats.refetch()} />
        </Card>
      ) : (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard label="Total user" icon={Users} value={stats.isLoading ? "…" : num(s.users)} />
          <StatCard
            label="Akun aktif"
            icon={UserCheck}
            value={stats.isLoading ? "…" : num(s.active_users)}
            hint={conversion != null ? `${conversion}% dari total akun` : undefined}
          />
          <StatCard label="Order lunas" icon={ShoppingCart} value={stats.isLoading ? "…" : num(s.paid_orders)} />
          <StatCard label="Order pending" icon={Clock} value={stats.isLoading ? "…" : num(s.pending_orders)} />
          <StatCard label="Total pendapatan" icon={Wallet} value={stats.isLoading ? "…" : rupiah(s.revenue)} />
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <OrdersCard title="Transaksi terbaru" description="5 order terakhir dari semua status." link="/orders" />
        <OrdersCard title="Menunggu pembayaran" description="Order pending yang belum dibayar." status="pending" link="/orders?status=pending" />
      </div>
    </>
  );
}

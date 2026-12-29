import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { ArrowLeft, Gauge, RefreshCw } from "lucide-react";
import { adminApi } from "@/api/admin";
import { errorMessage } from "@/api/client";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardHeader } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { DetailList } from "@/components/ui/DetailList";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ErrorState, LoadingState } from "@/components/ui/States";
import { LEDGER_TYPE, ROLE, SUBSCRIPTION_STATUS, USER_STATUS } from "@/lib/labels";
import { num, date, dateTime } from "@/lib/format";
import { AdjustQuotaDialog, ChangePlanDialog } from "./UserActions";

const signed = (n) => (n > 0 ? `+${num(n)}` : num(n));
const Delta = ({ value }) => <span className={`tabular-nums ${value < 0 ? "text-bad" : value > 0 ? "text-ok" : "text-text-dim"}`}>{signed(value)}</span>;

const usageColumns = [
  { header: "Waktu", accessorKey: "created_at", cell: (c) => <span className="whitespace-nowrap text-text-dim">{dateTime(c.getValue())}</span> },
  { header: "Jenis", accessorKey: "type", cell: (c) => <StatusBadge map={LEDGER_TYPE} value={c.getValue()} /> },
  { header: "Gambar", accessorKey: "images", meta: { align: "right" }, cell: (c) => <Delta value={c.getValue()} /> },
  { header: "Token", accessorKey: "tokens", meta: { align: "right" }, cell: (c) => <Delta value={c.getValue()} /> },
  { header: "Catatan", accessorKey: "note", cell: (c) => <span className="text-text-mut">{c.getValue() || "-"}</span> },
];

function UsageHistory({ userId }) {
  const [page, setPage] = useState(1);
  const params = { page, per_page: 20 };
  const query = useQuery({
    queryKey: ["admin", "user", userId, "usage", params],
    queryFn: () => adminApi.userUsage(userId, params),
    placeholderData: keepPreviousData,
  });
  return (
    <Card>
      <CardHeader title="Riwayat kuota" description="Setiap penambahan dan pemakaian kuota." />
      <DataTable
        columns={usageColumns}
        data={query.data?.data}
        query={query}
        page={page}
        perPage={20}
        total={query.data?.meta?.total}
        onPageChange={setPage}
        emptyTitle="Belum ada riwayat"
      />
    </Card>
  );
}

const linkClass = "text-accent hover:underline";

export function UserDetailPage() {
  const id = Number(useParams().id);
  const [dialog, setDialog] = useState(null); // "plan" | "quota"
  const query = useQuery({ queryKey: ["admin", "user", id], queryFn: () => adminApi.user(id) });

  const back = (
    <Link to="/users" className="mb-4 inline-flex items-center gap-1.5 text-sm text-text-mut hover:text-text">
      <ArrowLeft className="h-4 w-4" /> Semua user
    </Link>
  );
  if (query.isLoading) return <LoadingState />;
  if (query.isError)
    return (
      <>
        {back}
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      </>
    );

  const { user, subscription: sub, quota } = query.data;
  return (
    <>
      {back}
      <PageHeader
        title={user.name}
        description={user.email}
        actions={
          <>
            <Button variant="secondary" icon={Gauge} onClick={() => setDialog("quota")}>
              Ubah kuota
            </Button>
            <Button icon={RefreshCw} onClick={() => setDialog("plan")}>
              Ganti plan
            </Button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Profil" />
          <div className="px-5 py-4">
            <DetailList
              rows={[
                ["Status", <StatusBadge key="s" map={USER_STATUS} value={user.status} />],
                ["Role", <StatusBadge key="r" map={ROLE} value={user.role} />],
                ["Email", user.email_verified_at ? <Badge tone="ok">Terverifikasi</Badge> : <Badge tone="warn">Belum verifikasi</Badge>],
                ["No. HP", user.phone || "-"],
                ["Terdaftar", dateTime(user.created_at)],
                ["Pembelian plan", <Link key="o" className={linkClass} to={`/orders?q=${encodeURIComponent(user.email)}`}>{`${num(query.data.paid_plan_orders)} lunas`}</Link>],
                ["Pemakaian AI", <Link key="g" className={linkClass} to={`/generations?user_id=${user.id}`}>{`${num(query.data.generations)} generate`}</Link>],
              ]}
            />
          </div>
        </Card>
        <Card>
          <CardHeader title="Plan & sisa kuota" />
          <div className="px-5 py-4">
            <DetailList
              rows={[
                ["Plan", <strong key="p">{sub.plan.name}</strong>],
                ["Status", <StatusBadge key="s" map={SUBSCRIPTION_STATUS} value={sub.status} />],
                ["Periode", `${date(sub.started_at)} sampai ${date(sub.current_period_end)}`],
                ...(sub.grace_until ? [["Masa tenggang", `Sampai ${dateTime(sub.grace_until)}`]] : []),
                ["Sisa gambar", num(quota.images_left)],
                ["Sisa token", num(quota.tokens_left)],
                ["Sisa hari ini", `${num(quota.daily_images_left)} gambar`],
              ]}
            />
          </div>
        </Card>
      </div>

      <UsageHistory userId={id} />

      {dialog === "plan" && <ChangePlanDialog detail={query.data} onClose={() => setDialog(null)} />}
      {dialog === "quota" && <AdjustQuotaDialog detail={query.data} onClose={() => setDialog(null)} />}
    </>
  );
}

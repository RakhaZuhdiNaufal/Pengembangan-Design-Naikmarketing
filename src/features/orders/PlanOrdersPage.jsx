import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { CheckCircle2, Eye } from "lucide-react";
import { adminApi } from "@/api/admin";
import { errorMessage } from "@/api/client";
import { useListParams } from "@/hooks/useListParams";
import { toast } from "@/stores/toastStore";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { DetailList } from "@/components/ui/DetailList";
import { SearchInput } from "@/components/ui/SearchInput";
import { FilterTabs } from "@/components/ui/FilterTabs";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ORDER_STATUS, paymentLabel } from "@/lib/labels";
import { rupiah, dateTime } from "@/lib/format";

const STATUS_OPTIONS = [["", "Semua"], ...Object.entries(ORDER_STATUS).map(([k, s]) => [k, s.label])];
// Backend menolak mark-paid untuk order paid dan refunded
const canMarkPaid = (o) => !["paid", "refunded"].includes(o.status);

function PlanOrderDetail({ order, onClose, onMarkPaid }) {
  return (
    <Modal
      open
      onClose={onClose}
      title="Detail order plan"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Tutup
          </Button>
          {canMarkPaid(order) && (
            <Button icon={CheckCircle2} onClick={() => onMarkPaid(order)}>
              Tandai lunas
            </Button>
          )}
        </>
      }
    >
      <DetailList
        rows={[
          ["Kode order", <span key="c" className="font-mono text-xs">{order.order_number}</span>],
          ["Status", <StatusBadge key="s" map={ORDER_STATUS} value={order.status} />],
          ["User", <Link key="u" to={`/users/${order.user.id}`} className="text-accent hover:underline">{`${order.user.name} (${order.user.email})`}</Link>],
          ["Plan", order.plan.name],
          ...(order.discount > 0
            ? [
                ["Harga", rupiah(order.subtotal)],
                ["Voucher", `${order.voucher_code} (-${rupiah(order.discount)})`],
              ]
            : []),
          ["Total", <strong key="t">{rupiah(order.total)}</strong>],
          ["Metode bayar", paymentLabel(order.payment_type)],
          ["No. invoice", order.invoice_number ?? "-"],
          ["Dibuat", dateTime(order.created_at)],
          ["Dibayar", dateTime(order.paid_at)],
          ...(order.status === "pending" ? [["Batas bayar", dateTime(order.expired_at)]] : []),
        ]}
      />
    </Modal>
  );
}

export function PlanOrdersPage() {
  const list = useListParams();
  const qc = useQueryClient();
  const [detail, setDetail] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const params = { page: list.page, per_page: list.perPage, q: list.q, status: list.status };
  const query = useQuery({
    queryKey: ["admin", "plan-orders", params],
    queryFn: () => adminApi.planOrders(params),
    placeholderData: keepPreviousData,
  });

  const markPaid = useMutation({
    mutationFn: (order) => adminApi.markPlanOrderPaid(order.order_number),
    onSuccess: (res) => {
      toast.success(res.message);
      qc.invalidateQueries({ queryKey: ["admin"] });
      setConfirm(null);
      setDetail(null);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const columns = useMemo(
    () => [
      { header: "Kode order", accessorKey: "order_number", cell: (c) => <span className="whitespace-nowrap font-mono text-xs">{c.getValue()}</span> },
      {
        header: "User",
        cell: ({ row: { original: o } }) => (
          <Link to={`/users/${o.user.id}`} className="group block min-w-[160px]">
            <p className="text-text group-hover:text-accent group-hover:underline">{o.user.name}</p>
            <p className="text-xs text-text-dim">{o.user.email}</p>
          </Link>
        ),
      },
      { header: "Plan", cell: ({ row }) => <span className="text-text-mut">{row.original.plan.name}</span> },
      { header: "Total", accessorKey: "total", meta: { align: "right" }, cell: ({ row: { original: o } }) => (
          <div className="tabular-nums">
            {rupiah(o.total)}
            {o.discount > 0 && <p className="whitespace-nowrap text-xs text-text-dim">Voucher {o.voucher_code}</p>}
          </div>
        ) },
      { header: "Status", accessorKey: "status", cell: (c) => <StatusBadge map={ORDER_STATUS} value={c.getValue()} /> },
      { header: "Metode", accessorKey: "payment_type", cell: (c) => <span className="text-text-mut">{paymentLabel(c.getValue())}</span> },
      { header: "Dibuat", accessorKey: "created_at", cell: (c) => <span className="whitespace-nowrap text-text-dim">{dateTime(c.getValue())}</span> },
      {
        id: "actions",
        header: "",
        meta: { align: "right" },
        cell: ({ row: { original: o } }) => (
          <div className="flex justify-end gap-1">
            <Button size="sm" variant="ghost" className="px-2" icon={Eye} title="Detail" aria-label={`Detail ${o.order_number}`} onClick={() => setDetail(o)} />
            {canMarkPaid(o) && (
              <Button size="sm" variant="ghost" className="px-2" icon={CheckCircle2} title="Tandai lunas" aria-label={`Tandai lunas ${o.order_number}`} onClick={() => setConfirm(o)} />
            )}
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <>
      <PageHeader title="Transaksi" description="Order plan lewat Midtrans. Status lunas diubah otomatis oleh webhook." />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <SearchInput value={list.search} onChange={list.setSearch} placeholder="Cari kode order atau email..." />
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
          emptyTitle={list.q || list.status ? "Tidak ada order yang cocok" : "Belum ada pembelian plan"}
        />
      </Card>

      {detail && <PlanOrderDetail order={detail} onClose={() => setDetail(null)} onMarkPaid={setConfirm} />}
      <ConfirmDialog
        open={!!confirm}
        title="Tandai order lunas?"
        message={
          confirm && (
            <>
              Order <span className="font-mono text-text">{confirm.order_number}</span> sebesar{" "}
              <strong className="text-text">{rupiah(confirm.total)}</strong> akan dicatat lunas (metode manual). Plan {confirm.plan.name} untuk{" "}
              {confirm.user.email} langsung aktif dan invoice terbit. Lakukan hanya bila pembayaran sudah benar-benar diterima.
            </>
          )
        }
        confirmLabel="Tandai lunas"
        loading={markPaid.isPending}
        onConfirm={() => markPaid.mutate(confirm)}
        onClose={() => setConfirm(null)}
      />
    </>
  );
}

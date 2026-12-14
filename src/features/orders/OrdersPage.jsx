import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { CheckCircle2, Eye } from "lucide-react";
import { adminApi } from "@/api/admin";
import { errorMessage } from "@/api/client";
import { useListParams } from "@/hooks/useListParams";
import { toast } from "@/stores/toastStore";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { SearchInput } from "@/components/ui/SearchInput";
import { FilterTabs } from "@/components/ui/FilterTabs";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ORDER_STATUS, PAYMENT_TYPE } from "@/lib/labels";
import { rupiah, dateTime } from "@/lib/format";

const STATUS_OPTIONS = [
  ["", "Semua"],
  ["pending", "Pending"],
  ["paid", "Lunas"],
  ["failed", "Gagal"],
  ["expired", "Kedaluwarsa"],
  ["refunded", "Refund"],
];
// Backend menolak mark-paid untuk order paid dan refunded
const canMarkPaid = (o) => !["paid", "refunded"].includes(o.status);
const paymentLabel = (t) => (t ? PAYMENT_TYPE[t] ?? t : "-");

function OrderDetail({ order, onClose, onMarkPaid }) {
  if (!order) return null;
  const rows = [
    ["Kode order", <span key="c" className="font-mono text-xs">{order.order_code}</span>],
    ["Status", <StatusBadge key="s" map={ORDER_STATUS} value={order.status} />],
    ["User", `${order.user?.name} (${order.user?.email})`],
    ["Paket", order.product?.name ?? "-"],
    ["Subtotal", rupiah(order.subtotal)],
    ["Diskon", order.discount ? `- ${rupiah(order.discount)}` : "-"],
    ["Total", <strong key="t">{rupiah(order.total)}</strong>],
    ["Metode bayar", paymentLabel(order.payment_type)],
    ["Dibuat", dateTime(order.created_at)],
    ["Dibayar", dateTime(order.paid_at)],
  ];
  return (
    <Modal
      open
      onClose={onClose}
      title="Detail transaksi"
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
      <dl className="grid grid-cols-3 gap-y-3 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-text-dim">{k}</dt>
            <dd className="col-span-2 text-text">{v}</dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}

export function OrdersPage() {
  const list = useListParams();
  const qc = useQueryClient();
  const [detail, setDetail] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const params = { page: list.page, per_page: list.perPage, q: list.q, status: list.status };
  const query = useQuery({
    queryKey: ["admin", "orders", params],
    queryFn: () => adminApi.orders(params),
    placeholderData: keepPreviousData,
  });

  const markPaid = useMutation({
    mutationFn: (order) => adminApi.markOrderPaid(order.order_code),
    onSuccess: (res) => {
      toast.success(res.message || "Order ditandai lunas.");
      qc.invalidateQueries({ queryKey: ["admin"] });
      setConfirm(null);
      setDetail(null);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const columns = useMemo(
    () => [
      { header: "Kode order", accessorKey: "order_code", cell: (c) => <span className="font-mono text-xs">{c.getValue()}</span> },
      {
        header: "User",
        cell: ({ row: { original: o } }) => (
          <div className="min-w-[160px]">
            <p className="text-text">{o.user?.name}</p>
            <p className="text-xs text-text-dim">{o.user?.email}</p>
          </div>
        ),
      },
      { header: "Paket", cell: ({ row }) => <span className="text-text-mut">{row.original.product?.name ?? "-"}</span> },
      {
        header: "Total",
        accessorKey: "total",
        meta: { align: "right" },
        cell: ({ row: { original: o } }) => (
          <div className="tabular-nums">
            <p>{rupiah(o.total)}</p>
            {o.discount > 0 && <p className="text-xs text-text-dim">diskon {rupiah(o.discount)}</p>}
          </div>
        ),
      },
      { header: "Status", accessorKey: "status", cell: (c) => <StatusBadge map={ORDER_STATUS} value={c.getValue()} /> },
      { header: "Metode", accessorKey: "payment_type", cell: (c) => <span className="text-text-mut">{paymentLabel(c.getValue())}</span> },
      { header: "Dibuat", accessorKey: "created_at", cell: (c) => <span className="whitespace-nowrap text-text-dim">{dateTime(c.getValue())}</span> },
      {
        id: "actions",
        header: "",
        meta: { align: "right" },
        cell: ({ row: { original: o } }) => (
          <div className="flex justify-end gap-1">
            <Button size="sm" variant="ghost" className="px-2" icon={Eye} title="Detail" aria-label={`Detail ${o.order_code}`} onClick={() => setDetail(o)} />
            {canMarkPaid(o) && (
              <Button size="sm" variant="ghost" className="px-2" icon={CheckCircle2} title="Tandai lunas" aria-label={`Tandai lunas ${o.order_code}`} onClick={() => setConfirm(o)} />
            )}
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <>
      <PageHeader title="Transaksi" description="Order pembayaran Midtrans. Status lunas diubah otomatis oleh webhook." />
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
          emptyTitle={list.q || list.status ? "Tidak ada transaksi yang cocok" : "Belum ada transaksi"}
        />
      </Card>

      <OrderDetail order={detail} onClose={() => setDetail(null)} onMarkPaid={setConfirm} />
      <ConfirmDialog
        open={!!confirm}
        title="Tandai order lunas?"
        message={
          confirm && (
            <>
              Order <span className="font-mono text-text">{confirm.order_code}</span> sebesar{" "}
              <strong className="text-text">{rupiah(confirm.total)}</strong> akan dicatat lunas (metode manual) dan akun{" "}
              {confirm.user?.email} langsung diaktifkan. Lakukan hanya bila pembayaran sudah benar-benar diterima.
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

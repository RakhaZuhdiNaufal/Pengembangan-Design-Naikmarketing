import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { adminApi } from "@/api/admin";
import { errorMessage } from "@/api/client";
import { useListParams } from "@/hooks/useListParams";
import { toast } from "@/stores/toastStore";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { FilterTabs } from "@/components/ui/FilterTabs";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { COMMISSION_FLOW, COMMISSION_STATUS } from "@/lib/labels";
import { rupiah, dateTime } from "@/lib/format";

const STATUS_OPTIONS = [["", "Semua"], ["pending", "Menunggu"], ["approved", "Disetujui"], ["paid", "Dibayar"], ["cancelled", "Dibatalkan"]];

const ACTION = {
  approved: { label: "Setujui", tone: "primary", text: "Komisi disetujui dan siap dibayarkan ke affiliate." },
  paid: { label: "Tandai dibayar", tone: "primary", text: "Pastikan transfer ke affiliate sudah dilakukan. Status dibayar tidak bisa diubah lagi." },
  cancelled: { label: "Batalkan", tone: "danger", text: "Komisi dibatalkan dan tidak bisa diaktifkan lagi." },
};

export function CommissionsPage() {
  const list = useListParams();
  const qc = useQueryClient();
  const [pending, setPending] = useState(null); // { row, status }

  const params = { page: list.page, per_page: list.perPage, status: list.status };
  const query = useQuery({
    queryKey: ["admin", "commissions", params],
    queryFn: () => adminApi.commissions(params),
    placeholderData: keepPreviousData,
  });

  const update = useMutation({
    mutationFn: ({ row, status }) => adminApi.updateCommission(row.id, status),
    onSuccess: () => {
      toast.success("Status komisi diperbarui.");
      qc.invalidateQueries({ queryKey: ["admin", "commissions"] });
      setPending(null);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const columns = useMemo(
    () => [
      {
        header: "Affiliate",
        cell: ({ row: { original: c } }) => (
          <div className="min-w-[180px]">
            <p className="text-text">{c.affiliate?.user?.name ?? "-"}</p>
            <p className="text-xs text-text-dim">
              {c.affiliate?.user?.email} · <span className="font-mono">{c.affiliate?.code}</span>
            </p>
          </div>
        ),
      },
      {
        header: "Order",
        // planOrder = order plan, order = order paket lama. Salah satunya selalu null.
        cell: ({ row: { original: c } }) => (
          <div className="whitespace-nowrap">
            {c.planOrder && <p className="text-text">Plan {c.planOrder.planName}</p>}
            <p className="font-mono text-xs text-text-dim">{c.planOrder?.orderCode ?? c.order?.orderCode ?? "-"}</p>
          </div>
        ),
      },
      { header: "Komisi", accessorKey: "amount", meta: { align: "right" }, cell: (c) => <span className="tabular-nums">{rupiah(c.getValue())}</span> },
      { header: "Status", accessorKey: "status", cell: (c) => <StatusBadge map={COMMISSION_STATUS} value={c.getValue()} /> },
      { header: "Tanggal", accessorKey: "createdAt", cell: (c) => <span className="whitespace-nowrap text-text-dim">{dateTime(c.getValue())}</span> },
      {
        id: "actions",
        header: "",
        meta: { align: "right" },
        cell: ({ row: { original: c } }) => (
          <div className="flex justify-end gap-1">
            {COMMISSION_FLOW[c.status]?.map((s) => (
              <Button key={s} size="sm" variant="ghost" className={s === "cancelled" ? "hover:text-bad" : undefined} onClick={() => setPending({ row: c, status: s })}>
                {ACTION[s].label}
              </Button>
            ))}
          </div>
        ),
      },
    ],
    [],
  );

  const act = pending && ACTION[pending.status];
  return (
    <>
      <PageHeader title="Komisi Affiliate" description="Komisi dari pembelian plan pertama user yang daftar lewat kode referral. Alur: menunggu → disetujui → dibayar." />
      <Card>
        <div className="flex flex-wrap items-center justify-end gap-3 border-b border-border p-4">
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
          emptyTitle="Belum ada komisi"
          emptyDescription="Komisi muncul otomatis saat pembelian plan pertama dari kode referral lunas."
        />
      </Card>

      <ConfirmDialog
        open={!!pending}
        title={act ? `${act.label} komisi?` : ""}
        message={
          pending && (
            <>
              Komisi <strong className="text-text">{rupiah(pending.row.amount)}</strong> untuk {pending.row.affiliate?.user?.email}. {act.text}
            </>
          )
        }
        confirmLabel={act?.label}
        tone={act?.tone}
        loading={update.isPending}
        onConfirm={() => update.mutate(pending)}
        onClose={() => setPending(null)}
      />
    </>
  );
}

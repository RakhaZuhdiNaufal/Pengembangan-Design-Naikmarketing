import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Power, PowerOff } from "lucide-react";
import { adminApi } from "@/api/admin";
import { errorMessage } from "@/api/client";
import { toast } from "@/stores/toastStore";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { SERVICE } from "@/lib/labels";
import { num, rupiah } from "@/lib/format";
import { PlanForm } from "./PlanForm";

const PERIOD = { monthly: "bulan", yearly: "tahun" };

export function PlansPage() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(undefined); // undefined = tutup, null = tambah baru
  const [toggling, setToggling] = useState(null);
  const query = useQuery({ queryKey: ["admin", "plans"], queryFn: adminApi.plans });

  const toggle = useMutation({
    mutationFn: (p) => adminApi.updatePlan(p.id, { is_active: !p.is_active }),
    onSuccess: (p) => {
      toast.success(p.is_active ? "Plan diaktifkan." : "Plan dinonaktifkan.");
      qc.invalidateQueries({ queryKey: ["admin", "plans"] });
      setToggling(null);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const columns = useMemo(
    () => [
      {
        header: "Plan",
        cell: ({ row: { original: p } }) => (
          <div className="min-w-[180px] max-w-xs">
            <p className="flex items-center gap-2 font-medium text-text">
              {p.name} {p.badge && <Badge tone="info">{p.badge}</Badge>}
            </p>
            <p className="font-mono text-xs text-text-dim">{p.slug}</p>
          </div>
        ),
      },
      {
        header: "Harga",
        meta: { align: "right" },
        cell: ({ row: { original: p } }) => (
          <div className="whitespace-nowrap tabular-nums">
            <p className="text-text">{p.price ? rupiah(p.price) : "Gratis"}</p>
            {p.price > 0 && <p className="text-xs text-text-dim">per {PERIOD[p.billing_period]}</p>}
            {p.strike_price && <p className="text-xs text-text-dim line-through">{rupiah(p.strike_price)}</p>}
          </div>
        ),
      },
      {
        header: "Kuota per periode",
        cell: ({ row: { original: p } }) => (
          <div className="whitespace-nowrap text-text-mut">
            <p>{num(p.image_quota)} gambar</p>
            <p className="text-xs text-text-dim">{num(p.token_quota)} token</p>
          </div>
        ),
      },
      {
        header: "Batas gambar",
        cell: ({ row: { original: p } }) => (
          <div className="whitespace-nowrap text-text-mut">
            <p>{num(p.daily_image_limit)} per hari</p>
            <p className="text-xs text-text-dim">{p.max_images_per_request} per request</p>
          </div>
        ),
      },
      { header: "Layanan", cell: ({ row }) => <span className="whitespace-nowrap text-text-mut">{`${row.original.services.length} dari ${Object.keys(SERVICE).length}`}</span> },
      { header: "Pelanggan", accessorKey: "subscribers", meta: { align: "right" }, cell: (c) => <span className="tabular-nums">{num(c.getValue())}</span> },
      { header: "Status", accessorKey: "is_active", cell: (c) => <Badge tone={c.getValue() ? "ok" : "neutral"}>{c.getValue() ? "Aktif" : "Nonaktif"}</Badge> },
      {
        id: "actions",
        header: "",
        meta: { align: "right" },
        cell: ({ row: { original: p } }) => (
          <div className="flex justify-end gap-1">
            <Button size="sm" variant="ghost" className="px-2" icon={Pencil} title="Ubah" aria-label={`Ubah ${p.name}`} onClick={() => setEditing(p)} />
            {p.slug !== "free" && (
              <Button
                size="sm"
                variant="ghost"
                className={p.is_active ? "px-2 hover:text-bad" : "px-2"}
                icon={p.is_active ? PowerOff : Power}
                title={p.is_active ? "Nonaktifkan" : "Aktifkan"}
                aria-label={`${p.is_active ? "Nonaktifkan" : "Aktifkan"} ${p.name}`}
                onClick={() => setToggling(p)}
              />
            )}
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <>
      <PageHeader
        title="Plan & Kuota"
        description="Plan langganan yang dijual di aplikasi user. Plan tidak bisa dihapus, hanya dinonaktifkan."
        actions={
          <Button icon={Plus} onClick={() => setEditing(null)}>
            Tambah plan
          </Button>
        }
      />
      <Card>
        <DataTable columns={columns} data={query.data?.data} query={query} emptyTitle="Belum ada plan" />
      </Card>

      {editing !== undefined && <PlanForm plan={editing} onClose={() => setEditing(undefined)} />}
      <ConfirmDialog
        open={!!toggling}
        title={toggling?.is_active ? "Nonaktifkan plan?" : "Aktifkan plan?"}
        message={
          toggling?.is_active
            ? `"${toggling?.name}" tidak akan tampil di halaman harga dan tidak bisa dibeli lagi. Pelanggan yang sudah memakainya tidak berubah.`
            : `"${toggling?.name}" akan tampil lagi di halaman harga dan bisa dibeli.`
        }
        confirmLabel={toggling?.is_active ? "Nonaktifkan" : "Aktifkan"}
        tone={toggling?.is_active ? "danger" : "primary"}
        loading={toggle.isPending}
        onConfirm={() => toggle.mutate(toggling)}
        onClose={() => setToggling(null)}
      />
    </>
  );
}

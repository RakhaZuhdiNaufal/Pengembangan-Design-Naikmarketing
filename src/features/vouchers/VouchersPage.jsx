import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Pencil, Plus, Power, PowerOff } from "lucide-react";
import { adminApi } from "@/api/admin";
import { errorMessage } from "@/api/client";
import { toast } from "@/stores/toastStore";
import { applyServerErrors, intOrNull } from "@/lib/forms";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Field, Input, Select, Toggle } from "@/components/ui/Field";
import { VOUCHER_TYPE } from "@/lib/labels";
import { rupiah, dateTime, toLocalInput, num } from "@/lib/format";

const optionalDate = z.preprocess((v) => (v ? new Date(v).toISOString() : null), z.string().nullable());

// Aturan sama dengan voucherBase + checkVoucher di backend
const schema = z
  .object({
    code: z.string().trim().min(3, "Kode minimal 3 karakter.").max(30, "Kode maksimal 30 karakter.").regex(/^[A-Za-z0-9_-]+$/, "Kode hanya boleh huruf, angka, - dan _."),
    type: z.enum(["percent", "fixed"]),
    value: z.coerce.number({ invalid_type_error: "Nilai wajib diisi." }).int("Nilai harus bilangan bulat.").min(1, "Nilai minimal 1.").max(1_000_000_000),
    quota: z.preprocess(intOrNull, z.number().int().min(1, "Kuota minimal 1.").max(1_000_000).nullable()),
    starts_at: optionalDate,
    ends_at: optionalDate,
    is_active: z.boolean(),
  })
  .refine((b) => b.type !== "percent" || b.value <= 100, { message: "Diskon persen maksimal 100.", path: ["value"] })
  .refine((b) => !b.starts_at || !b.ends_at || new Date(b.ends_at) > new Date(b.starts_at), {
    message: "Tanggal berakhir harus setelah tanggal mulai.",
    path: ["ends_at"],
  });

const valueLabel = (v) => (v.type === "percent" ? `${v.value}%` : rupiah(v.value));

function voucherState(v) {
  const now = new Date();
  if (!v.isActive) return ["Nonaktif", "neutral"];
  if (v.endsAt && new Date(v.endsAt) < now) return ["Berakhir", "neutral"];
  if (v.startsAt && new Date(v.startsAt) > now) return ["Terjadwal", "info"];
  if (v.quota != null && v.used >= v.quota) return ["Kuota habis", "warn"];
  return ["Aktif", "ok"];
}

function VoucherForm({ voucher, onClose }) {
  const qc = useQueryClient();
  const isEdit = !!voucher;
  const { register, handleSubmit, formState, setError, watch } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      code: voucher?.code ?? "",
      type: voucher?.type ?? "percent",
      value: voucher?.value ?? "",
      quota: voucher?.quota ?? "",
      starts_at: toLocalInput(voucher?.startsAt),
      ends_at: toLocalInput(voucher?.endsAt),
      is_active: voucher?.isActive ?? true,
    },
  });

  const save = useMutation({
    mutationFn: (body) => (isEdit ? adminApi.updateVoucher(voucher.id, body) : adminApi.createVoucher(body)),
    onSuccess: () => {
      toast.success(isEdit ? "Voucher diperbarui." : "Voucher ditambahkan.");
      qc.invalidateQueries({ queryKey: ["admin", "vouchers"] });
      onClose();
    },
    onError: (err) => applyServerErrors(err, setError),
  });

  const e = formState.errors;
  const type = watch("type");
  return (
    <Modal
      open
      onClose={onClose}
      title={isEdit ? `Ubah voucher ${voucher.code}` : "Tambah voucher"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            Batal
          </Button>
          <Button type="submit" form="voucher-form" loading={save.isPending}>
            Simpan
          </Button>
        </>
      }
    >
      <form id="voucher-form" onSubmit={handleSubmit((v) => save.mutate(v))} noValidate className="space-y-4">
        <Field label="Kode voucher" hint="Otomatis jadi huruf besar. Contoh: HEMAT50" error={e.code?.message}>
          <Input className="uppercase" error={e.code} {...register("code")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tipe diskon" error={e.type?.message}>
            <Select {...register("type")}>
              <option value="percent">Persen (%)</option>
              <option value="fixed">Potongan tetap (Rp)</option>
            </Select>
          </Field>
          <Field label={type === "percent" ? "Diskon (%)" : "Potongan (Rp)"} error={e.value?.message}>
            <Input type="number" min={1} max={type === "percent" ? 100 : undefined} inputMode="numeric" error={e.value} {...register("value")} />
          </Field>
        </div>
        <Field
          label="Kuota pemakaian (opsional)"
          hint={isEdit ? `Sudah terpakai ${num(voucher.used)}x. Kosongkan untuk tanpa batas.` : "Kosongkan untuk tanpa batas."}
          error={e.quota?.message}
        >
          <Input type="number" min={1} inputMode="numeric" error={e.quota} {...register("quota")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Mulai berlaku (opsional)" error={e.starts_at?.message}>
            <Input type="datetime-local" error={e.starts_at} {...register("starts_at")} />
          </Field>
          <Field label="Berakhir (opsional)" error={e.ends_at?.message}>
            <Input type="datetime-local" error={e.ends_at} {...register("ends_at")} />
          </Field>
        </div>
        <Toggle label="Aktif" description="Voucher nonaktif ditolak saat checkout." {...register("is_active")} />
      </form>
    </Modal>
  );
}

export function VouchersPage() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(undefined);
  const [toggling, setToggling] = useState(null);
  const query = useQuery({ queryKey: ["admin", "vouchers"], queryFn: adminApi.vouchers });

  const toggle = useMutation({
    mutationFn: (v) => adminApi.updateVoucher(v.id, { is_active: !v.isActive }),
    onSuccess: (v) => {
      toast.success(v.isActive ? "Voucher diaktifkan." : "Voucher dinonaktifkan.");
      qc.invalidateQueries({ queryKey: ["admin", "vouchers"] });
      setToggling(null);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const columns = useMemo(
    () => [
      { header: "Kode", accessorKey: "code", cell: (c) => <span className="font-mono text-sm font-medium">{c.getValue()}</span> },
      {
        header: "Diskon",
        cell: ({ row: { original: v } }) => (
          <div>
            <p className="tabular-nums text-text">{valueLabel(v)}</p>
            <p className="text-xs text-text-dim">{VOUCHER_TYPE[v.type]}</p>
          </div>
        ),
      },
      {
        header: "Terpakai",
        meta: { align: "right" },
        cell: ({ row: { original: v } }) => (
          <span className="tabular-nums text-text-mut">
            {num(v.used)} / {v.quota != null ? num(v.quota) : "∞"}
          </span>
        ),
      },
      {
        header: "Periode",
        cell: ({ row: { original: v } }) => (
          <span className="whitespace-nowrap text-xs text-text-dim">
            {v.startsAt || v.endsAt ? `${v.startsAt ? dateTime(v.startsAt) : "…"} – ${v.endsAt ? dateTime(v.endsAt) : "…"}` : "Tanpa batas waktu"}
          </span>
        ),
      },
      {
        header: "Status",
        cell: ({ row }) => {
          const [label, tone] = voucherState(row.original);
          return <Badge tone={tone}>{label}</Badge>;
        },
      },
      {
        id: "actions",
        header: "",
        meta: { align: "right" },
        cell: ({ row: { original: v } }) => (
          <div className="flex justify-end gap-1">
            <Button size="sm" variant="ghost" className="px-2" icon={Pencil} title="Ubah" aria-label={`Ubah voucher ${v.code}`} onClick={() => setEditing(v)} />
            <Button
              size="sm"
              variant="ghost"
              className={v.isActive ? "px-2 hover:text-bad" : "px-2"}
              icon={v.isActive ? PowerOff : Power}
              title={v.isActive ? "Nonaktifkan" : "Aktifkan"}
              aria-label={`${v.isActive ? "Nonaktifkan" : "Aktifkan"} voucher ${v.code}`}
              onClick={() => setToggling(v)}
            />
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <>
      <PageHeader
        title="Voucher"
        description="Kode diskon untuk pembelian plan. Satu akun hanya bisa memakai tiap voucher sekali."
        actions={
          <Button icon={Plus} onClick={() => setEditing(null)}>
            Tambah voucher
          </Button>
        }
      />
      <Card>
        <DataTable columns={columns} data={query.data?.data} query={query} emptyTitle="Belum ada voucher" emptyDescription="Buat voucher untuk promo atau kompensasi." />
      </Card>

      {editing !== undefined && <VoucherForm voucher={editing} onClose={() => setEditing(undefined)} />}
      <ConfirmDialog
        open={!!toggling}
        title={toggling?.isActive ? "Nonaktifkan voucher?" : "Aktifkan voucher?"}
        message={toggling?.isActive ? `Voucher ${toggling?.code} tidak bisa dipakai lagi saat checkout.` : `Voucher ${toggling?.code} bisa dipakai lagi saat checkout.`}
        confirmLabel={toggling?.isActive ? "Nonaktifkan" : "Aktifkan"}
        tone={toggling?.isActive ? "danger" : "primary"}
        loading={toggle.isPending}
        onConfirm={() => toggle.mutate(toggling)}
        onClose={() => setToggling(null)}
      />
    </>
  );
}

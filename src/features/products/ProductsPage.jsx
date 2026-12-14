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
import { Field, Input, Textarea, Toggle } from "@/components/ui/Field";
import { rupiah, dateTime } from "@/lib/format";

// Aturan sama dengan productBase di backend
const schema = z
  .object({
    code: z.string().trim().min(1, "Kode wajib diisi.").max(30, "Kode maksimal 30 karakter.").regex(/^[A-Za-z0-9_-]+$/, "Kode hanya boleh huruf, angka, - dan _."),
    name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(100, "Nama maksimal 100 karakter."),
    description: z.string().trim().max(2000, "Deskripsi maksimal 2000 karakter."),
    price: z.coerce.number({ invalid_type_error: "Harga wajib diisi." }).int("Harga harus bilangan bulat.").min(1000, "Harga minimal Rp1.000.").max(1_000_000_000),
    strike_price: z.preprocess(intOrNull, z.number().int().min(0).max(1_000_000_000).nullable()),
    is_active: z.boolean(),
  })
  .refine((b) => b.strike_price == null || b.strike_price > b.price, {
    message: "Harga coret harus lebih besar dari harga.",
    path: ["strike_price"],
  });

function ProductForm({ product, onClose }) {
  const qc = useQueryClient();
  const isEdit = !!product;
  const { register, handleSubmit, formState, setError, watch } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      code: product?.code ?? "",
      name: product?.name ?? "",
      description: product?.description ?? "",
      price: product?.price ?? "",
      strike_price: product?.strikePrice ?? "",
      is_active: product?.isActive ?? true,
    },
  });

  const save = useMutation({
    mutationFn: (body) => (isEdit ? adminApi.updateProduct(product.id, body) : adminApi.createProduct(body)),
    onSuccess: () => {
      toast.success(isEdit ? "Paket diperbarui." : "Paket ditambahkan.");
      qc.invalidateQueries({ queryKey: ["admin", "products"] });
      onClose();
    },
    onError: (err) => applyServerErrors(err, setError),
  });

  const onSubmit = (v) => {
    const body = { ...v, description: v.description || null };
    if (isEdit) delete body.code; // kode dipakai frontend user (mis. "regular"), tidak diubah dari sini
    save.mutate(body);
  };

  const e = formState.errors;
  const price = Number(watch("price")) || 0;
  const strike = Number(watch("strike_price")) || 0;
  const discount = strike > price && price > 0 ? Math.round((1 - price / strike) * 100) : null;

  return (
    <Modal
      open
      onClose={onClose}
      title={isEdit ? `Ubah paket: ${product.name}` : "Tambah paket"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            Batal
          </Button>
          <Button type="submit" form="product-form" loading={save.isPending}>
            Simpan
          </Button>
        </>
      }
    >
      <form id="product-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Field label="Kode paket" hint={isEdit ? "Kode tidak bisa diubah karena dipakai frontend user." : "Huruf kecil, angka, - dan _. Contoh: regular"} error={e.code?.message}>
          <Input disabled={isEdit} error={e.code} {...register("code")} />
        </Field>
        <Field label="Nama paket" error={e.name?.message}>
          <Input error={e.name} {...register("name")} />
        </Field>
        <Field label="Deskripsi" error={e.description?.message}>
          <Textarea error={e.description} {...register("description")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Harga (Rp)" error={e.price?.message} hint={price ? rupiah(price) : undefined}>
            <Input type="number" min={1000} step={1000} inputMode="numeric" error={e.price} {...register("price")} />
          </Field>
          <Field label="Harga coret (Rp, opsional)" error={e.strike_price?.message} hint={discount != null ? `Tampil hemat ${discount}%` : undefined}>
            <Input type="number" min={0} step={1000} inputMode="numeric" error={e.strike_price} {...register("strike_price")} />
          </Field>
        </div>
        <Toggle label="Aktif" description="Paket nonaktif tidak tampil di halaman harga dan tidak bisa dibeli." {...register("is_active")} />
      </form>
    </Modal>
  );
}

export function ProductsPage() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(undefined); // undefined = tutup, null = tambah baru
  const [toggling, setToggling] = useState(null);
  const query = useQuery({ queryKey: ["admin", "products"], queryFn: adminApi.products });

  const toggle = useMutation({
    mutationFn: (p) => adminApi.updateProduct(p.id, { is_active: !p.isActive }),
    onSuccess: (p) => {
      toast.success(p.isActive ? "Paket diaktifkan." : "Paket dinonaktifkan.");
      qc.invalidateQueries({ queryKey: ["admin", "products"] });
      setToggling(null);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const columns = useMemo(
    () => [
      {
        header: "Paket",
        cell: ({ row: { original: p } }) => (
          <div className="min-w-[220px] max-w-md">
            <p className="font-medium text-text">{p.name}</p>
            <p className="font-mono text-xs text-text-dim">{p.code}</p>
            {p.description && <p className="mt-1 line-clamp-1 text-xs text-text-mut">{p.description}</p>}
          </div>
        ),
      },
      {
        header: "Harga",
        meta: { align: "right" },
        cell: ({ row: { original: p } }) => (
          <div className="tabular-nums">
            <p className="text-text">{rupiah(p.price)}</p>
            {p.strikePrice && <p className="text-xs text-text-dim line-through">{rupiah(p.strikePrice)}</p>}
          </div>
        ),
      },
      { header: "Status", accessorKey: "isActive", cell: (c) => <Badge tone={c.getValue() ? "ok" : "neutral"}>{c.getValue() ? "Aktif" : "Nonaktif"}</Badge> },
      { header: "Diubah", accessorKey: "updatedAt", cell: (c) => <span className="whitespace-nowrap text-text-dim">{dateTime(c.getValue())}</span> },
      {
        id: "actions",
        header: "",
        meta: { align: "right" },
        cell: ({ row: { original: p } }) => (
          <div className="flex justify-end gap-1">
            <Button size="sm" variant="ghost" className="px-2" icon={Pencil} title="Ubah" aria-label={`Ubah ${p.name}`} onClick={() => setEditing(p)} />
            <Button
              size="sm"
              variant="ghost"
              className={p.isActive ? "px-2 hover:text-bad" : "px-2"}
              icon={p.isActive ? PowerOff : Power}
              title={p.isActive ? "Nonaktifkan" : "Aktifkan"}
              aria-label={`${p.isActive ? "Nonaktifkan" : "Aktifkan"} ${p.name}`}
              onClick={() => setToggling(p)}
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
        title="Paket"
        description="Paket harga yang bisa dibeli user. Paket tidak bisa dihapus, hanya dinonaktifkan."
        actions={
          <Button icon={Plus} onClick={() => setEditing(null)}>
            Tambah paket
          </Button>
        }
      />
      <Card>
        <DataTable columns={columns} data={query.data?.data} query={query} emptyTitle="Belum ada paket" />
      </Card>

      {editing !== undefined && <ProductForm product={editing} onClose={() => setEditing(undefined)} />}
      <ConfirmDialog
        open={!!toggling}
        title={toggling?.isActive ? "Nonaktifkan paket?" : "Aktifkan paket?"}
        message={
          toggling?.isActive
            ? `"${toggling?.name}" tidak akan tampil di halaman harga dan tidak bisa dibeli lagi. Order yang sudah ada tidak berubah.`
            : `"${toggling?.name}" akan tampil lagi di halaman harga dan bisa dibeli.`
        }
        confirmLabel={toggling?.isActive ? "Nonaktifkan" : "Aktifkan"}
        tone={toggling?.isActive ? "danger" : "primary"}
        loading={toggle.isPending}
        onConfirm={() => toggle.mutate(toggling)}
        onClose={() => setToggling(null)}
      />
    </>
  );
}

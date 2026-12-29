import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { TriangleAlert } from "lucide-react";
import { adminApi } from "@/api/admin";
import { toast } from "@/stores/toastStore";
import { applyServerErrors, intOrNull } from "@/lib/forms";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea, Toggle } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { QUALITY, SERVICE, SIZE } from "@/lib/labels";
import { num, rupiah } from "@/lib/format";

const COST_LIMIT = 0.6; // Peringatan bila biaya AI melebihi 60% harga plan (Bagian 7.4 d)

const int = (label, min, max) =>
  z.preprocess(
    intOrNull,
    z
      .number({ invalid_type_error: `${label} wajib diisi.` })
      .int(`${label} harus bilangan bulat.`)
      .min(min, `${label} minimal ${num(min)}.`)
      .max(max, `${label} maksimal ${num(max)}.`),
  );
const MAX = 1_000_000_000;
const pick = (message) => z.array(z.string()).min(1, message);

// Aturan sama dengan planBase dan checkPlan di backend (routes/adminPlans.js),
// ditambah batas harian dan per request dari Bagian 7.4 d.
const schema = z
  .object({
    slug: z.string().trim().toLowerCase().min(1, "Kode wajib diisi.").max(30, "Kode maksimal 30 karakter.").regex(/^[a-z0-9_-]+$/, "Kode hanya boleh huruf, angka, - dan _."),
    name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(60, "Nama maksimal 60 karakter."),
    description: z.string().trim().max(255, "Deskripsi maksimal 255 karakter."),
    badge: z.string().trim().max(40, "Label maksimal 40 karakter."),
    price: int("Harga", 0, MAX),
    strike_price: z.preprocess(intOrNull, z.number().int("Harga coret harus bilangan bulat.").min(0).max(MAX).nullable()),
    billing_period: z.enum(["monthly", "yearly"]),
    image_quota: int("Kuota gambar", 0, MAX),
    token_quota: int("Kuota token", 0, MAX),
    daily_image_limit: int("Batas harian", 0, MAX),
    max_images_per_request: int("Gambar per request", 1, 4),
    max_output_tokens: int("Token output teks", 100, 16_000),
    gallery_retention_days: int("Lama simpan galeri", 1, 3650),
    allowed_qualities: pick("Pilih minimal satu kualitas."),
    allowed_sizes: pick("Pilih minimal satu ukuran."),
    services: pick("Pilih minimal satu layanan."),
    is_active: z.boolean(),
  })
  .superRefine((b, ctx) => {
    const fail = (path, message) => ctx.addIssue({ code: "custom", path: [path], message });
    if (b.slug !== "free" && b.price < 1000) fail("price", "Harga minimal Rp1.000.");
    if (b.strike_price != null && b.strike_price <= b.price) fail("strike_price", "Harga coret harus lebih besar dari harga.");
    if (b.daily_image_limit > b.image_quota) fail("daily_image_limit", "Tidak boleh lebih besar dari kuota gambar.");
    if (b.max_images_per_request > b.daily_image_limit) fail("max_images_per_request", "Tidak boleh lebih besar dari batas harian.");
  });

const EMPTY = {
  slug: "",
  name: "",
  description: "",
  badge: "",
  price: "",
  strike_price: "",
  billing_period: "monthly",
  image_quota: "",
  token_quota: "",
  daily_image_limit: "",
  max_images_per_request: 1,
  max_output_tokens: "",
  gallery_retention_days: "",
  allowed_qualities: [],
  allowed_sizes: [],
  services: [],
  is_active: true,
};

const toForm = (plan) => (plan ? Object.fromEntries(Object.keys(EMPTY).map((k) => [k, plan[k] ?? EMPTY[k]])) : EMPTY);

function CheckGroup({ label, options, error, registration }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs font-medium text-text-mut">{label}</legend>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {Object.entries(options).map(([value, text]) => (
          <label key={value} className="flex cursor-pointer items-center gap-2 text-sm text-text">
            <input type="checkbox" value={value} className="h-4 w-4 accent-[var(--accent)]" {...registration} />
            {text}
          </label>
        ))}
      </div>
      {error && <p className="mt-1 text-xs text-bad">{error}</p>}
    </fieldset>
  );
}

// Harga token belum tersedia dari backend, jadi diisi admin saat menghitung dan tidak disimpan.
function CostSimulation({ price, tokens }) {
  const [rate, setRate] = useState("");
  const cost = (tokens / 1_000_000) * (Number(rate) || 0);
  const share = price > 0 ? cost / price : null;
  const over = share != null && share > COST_LIMIT;
  return (
    <div className="rounded-lg border border-border bg-bg-deep p-4">
      <p className="text-sm font-medium text-text">Simulasi biaya AI</p>
      <div className="mt-3 grid items-start gap-4 sm:grid-cols-2">
        <Field label="Harga AI per 1 juta token (Rp)" hint="Hanya untuk hitungan, tidak disimpan.">
          <Input type="number" min={0} inputMode="numeric" value={rate} onChange={(e) => setRate(e.target.value)} />
        </Field>
        <div className="text-sm">
          <p className="text-xs text-text-dim">Biaya maksimal per pelanggan</p>
          <p className="mt-1.5 font-medium tabular-nums text-text">{rate ? rupiah(cost) : "-"}</p>
          {rate && share != null && <p className="text-xs text-text-dim">{num(Math.round(share * 100))}% dari harga plan</p>}
        </div>
      </div>
      {rate && over && (
        <p role="alert" className="mt-3 flex gap-2 text-xs text-warn">
          <TriangleAlert className="h-4 w-4 shrink-0" /> Biaya AI melebihi 60% harga plan. Naikkan harga atau kurangi kuota token.
        </p>
      )}
    </div>
  );
}

export function PlanForm({ plan, onClose }) {
  const qc = useQueryClient();
  const isEdit = !!plan;
  const isFree = plan?.slug === "free";
  const { register, handleSubmit, formState, setError, watch } = useForm({ resolver: zodResolver(schema), defaultValues: toForm(plan) });

  const save = useMutation({
    mutationFn: (body) => (isEdit ? adminApi.updatePlan(plan.id, body) : adminApi.createPlan(body)),
    onSuccess: () => {
      toast.success(isEdit ? "Plan diperbarui." : "Plan ditambahkan.");
      qc.invalidateQueries({ queryKey: ["admin", "plans"] });
      onClose();
    },
    onError: (err) => applyServerErrors(err, setError),
  });

  const onSubmit = (v) => {
    const body = { ...v, badge: v.badge || null };
    if (isEdit) delete body.slug; // backend tidak mengizinkan kode diubah
    save.mutate(body);
  };

  const e = formState.errors;
  const price = Number(watch("price")) || 0;
  const tokens = Number(watch("token_quota")) || 0;
  const number = (name, label, props) => (
    <Field label={label} error={e[name]?.message} hint={props?.hint}>
      <Input type="number" min={0} inputMode="numeric" error={e[name]} readOnly={props?.readOnly} {...register(name)} />
    </Field>
  );

  return (
    <Modal
      open
      onClose={save.isPending ? undefined : onClose}
      width="max-w-3xl"
      title={isEdit ? `Ubah plan: ${plan.name}` : "Tambah plan"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            Batal
          </Button>
          <Button type="submit" form="plan-form" loading={save.isPending}>
            Simpan
          </Button>
        </>
      }
    >
      <form id="plan-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        {isEdit && (
          <p className="rounded-lg bg-bg-elev px-4 py-3 text-xs text-text-mut">
            Harga dan kuota baru berlaku untuk pembelian berikutnya. Batas harian, per request, kualitas, ukuran, dan layanan langsung berlaku untuk semua pelanggan plan ini.
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama plan" error={e.name?.message}>
            <Input error={e.name} {...register("name")} />
          </Field>
          <Field label="Kode" hint={isEdit ? "Kode tidak bisa diubah." : "Huruf kecil, angka, - dan _. Contoh: starter"} error={e.slug?.message}>
            <Input readOnly={isEdit} className={isEdit ? "opacity-60" : undefined} error={e.slug} {...register("slug")} />
          </Field>
        </div>
        <Field label="Deskripsi" error={e.description?.message}>
          <Textarea rows={2} error={e.description} {...register("description")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          {number("price", "Harga (Rp)", { hint: isFree ? "Plan Free harus gratis." : rupiah(price), readOnly: isFree })}
          {number("strike_price", "Harga coret (Rp, opsional)")}
          <Field label="Periode" error={e.billing_period?.message}>
            <Select {...register("billing_period")}>
              <option value="monthly">Bulanan (30 hari)</option>
              <option value="yearly">Tahunan (365 hari)</option>
            </Select>
          </Field>
          <Field label="Label (opsional)" hint="Contoh: Paling Populer" error={e.badge?.message}>
            <Input error={e.badge} {...register("badge")} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {number("image_quota", "Kuota gambar per periode")}
          {number("token_quota", "Kuota token per periode")}
          {number("daily_image_limit", "Batas gambar per hari")}
          {number("max_images_per_request", "Gambar per request (1-4)")}
          {number("max_output_tokens", "Token output teks")}
          {number("gallery_retention_days", "Simpan galeri (hari)")}
        </div>
        <CheckGroup label="Kualitas" options={QUALITY} error={e.allowed_qualities?.message} registration={register("allowed_qualities")} />
        <CheckGroup label="Ukuran" options={SIZE} error={e.allowed_sizes?.message} registration={register("allowed_sizes")} />
        <CheckGroup label="Layanan yang dibuka" options={SERVICE} error={e.services?.message} registration={register("services")} />
        {!isFree && <CostSimulation price={price} tokens={tokens} />}
        {!isFree && <Toggle label="Aktif" description="Plan nonaktif tidak tampil di halaman harga dan tidak bisa dibeli." {...register("is_active")} />}
      </form>
    </Modal>
  );
}

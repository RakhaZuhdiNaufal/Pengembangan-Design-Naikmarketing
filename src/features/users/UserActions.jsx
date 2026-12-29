import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { adminApi } from "@/api/admin";
import { errorMessage } from "@/api/client";
import { toast } from "@/stores/toastStore";
import { applyServerErrors, intOrNull } from "@/lib/forms";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { ErrorState, LoadingState } from "@/components/ui/States";
import { num, rupiah } from "@/lib/format";

function useUserAction(userId, mutationFn, { onDone, onError }) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (res) => {
      toast.success(res.message);
      qc.invalidateQueries({ queryKey: ["admin", "user", userId] });
      qc.invalidateQueries({ queryKey: ["admin", "plans"] });
      onDone();
    },
    onError,
  });
}

function Footer({ form, label, tone, loading, disabled, onClose }) {
  return (
    <>
      <Button variant="secondary" onClick={onClose} disabled={loading}>
        Batal
      </Button>
      <Button type="submit" form={form} variant={tone} loading={loading} disabled={disabled}>
        {label}
      </Button>
    </>
  );
}

export function ChangePlanDialog({ detail, onClose }) {
  const { user, subscription, quota } = detail;
  const current = subscription.plan;
  const plans = useQuery({ queryKey: ["admin", "plans"], queryFn: adminApi.plans });
  const [slug, setSlug] = useState("");
  const save = useUserAction(user.id, () => adminApi.setUserPlan(user.id, slug), {
    onDone: onClose,
    onError: (err) => toast.error(errorMessage(err)),
  });

  // Backend menolak Free ke Free
  const options = plans.data?.data.filter((p) => !(p.slug === "free" && current.slug === "free")) ?? [];
  const next = options.find((p) => p.slug === slug);
  const toFree = slug === "free";

  return (
    <Modal
      open
      onClose={save.isPending ? undefined : onClose}
      title="Ganti plan tanpa pembayaran"
      footer={<Footer form="plan-change" label="Ganti plan" tone={toFree ? "danger" : "primary"} loading={save.isPending} disabled={!next} onClose={onClose} />}
    >
      {plans.isLoading ? (
        <LoadingState />
      ) : plans.isError ? (
        <ErrorState message={errorMessage(plans.error)} onRetry={() => plans.refetch()} />
      ) : (
        <form
          id="plan-change"
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <p className="text-sm text-text-mut">
            {user.email} sekarang memakai plan <strong className="text-text">{current.name}</strong>.
          </p>
          <Field label="Plan baru">
            <Select value={slug} onChange={(e) => setSlug(e.target.value)}>
              <option value="">Pilih plan</option>
              {options.map((p) => (
                <option key={p.id} value={p.slug}>
                  {`${p.name} (${p.price ? rupiah(p.price) : "gratis"})${p.slug === current.slug ? ", perpanjang" : ""}${p.is_active ? "" : ", nonaktif"}`}
                </option>
              ))}
            </Select>
          </Field>
          {next && (
            <p className={`text-xs ${toFree ? "text-bad" : "text-text-dim"}`}>
              {toFree
                ? `Sisa kuota ${num(quota.images_left)} gambar dan ${num(quota.tokens_left)} token hangus, lalu user kembali ke jatah Free.`
                : `Periode baru ${next.billing_period === "yearly" ? 365 : 30} hari dimulai sekarang dengan ${num(next.image_quota)} gambar dan ${num(next.token_quota)} token. Sisa kuota plan berbayar yang masih aktif ikut dibawa.`}{" "}
              User mendapat notifikasi.
            </p>
          )}
        </form>
      )}
    </Modal>
  );
}

const LIMIT = 1_000_000_000;
const amount = z.preprocess(
  (v) => intOrNull(v) ?? 0,
  z.number().int("Harus bilangan bulat.").min(0, "Tidak boleh negatif.").max(LIMIT, "Angka terlalu besar."),
);
const quotaSchema = z
  .object({
    direction: z.enum(["add", "reduce"]),
    images: amount,
    tokens: amount,
    note: z.string().trim().min(3, "Alasan minimal 3 karakter.").max(200, "Alasan maksimal 200 karakter."),
  })
  .refine((b) => b.images || b.tokens, { message: "Isi jumlah gambar atau token yang diubah.", path: ["images"] });

export function AdjustQuotaDialog({ detail, onClose }) {
  const { user, quota } = detail;
  const { register, handleSubmit, formState, setError, watch } = useForm({
    resolver: zodResolver(quotaSchema),
    defaultValues: { direction: "add", images: "", tokens: "", note: "" },
  });
  const save = useUserAction(user.id, (body) => adminApi.adjustQuota(user.id, body), {
    onDone: onClose,
    onError: (err) => applyServerErrors(err, setError),
  });

  const reduce = watch("direction") === "reduce";
  const onSubmit = ({ direction, images, tokens, note }) => {
    const sign = direction === "reduce" ? -1 : 1;
    if (sign < 0 && images > quota.images_left) return setError("images", { message: `Sisa kuota hanya ${num(quota.images_left)} gambar.` });
    if (sign < 0 && tokens > quota.tokens_left) return setError("tokens", { message: `Sisa kuota hanya ${num(quota.tokens_left)} token.` });
    save.mutate({ images: images ? sign * images : 0, tokens: tokens ? sign * tokens : 0, note });
  };

  const e = formState.errors;
  return (
    <Modal
      open
      onClose={save.isPending ? undefined : onClose}
      title="Ubah kuota"
      footer={<Footer form="quota-form" label={reduce ? "Kurangi kuota" : "Tambah kuota"} tone={reduce ? "danger" : "primary"} loading={save.isPending} onClose={onClose} />}
    >
      <form id="quota-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <p className="text-sm text-text-mut">
          Sisa kuota {user.email}: {num(quota.images_left)} gambar dan {num(quota.tokens_left)} token.
        </p>
        <Field label="Perubahan">
          <Select {...register("direction")}>
            <option value="add">Tambah kuota</option>
            <option value="reduce">Kurangi kuota</option>
          </Select>
        </Field>
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <Field label="Jumlah gambar" error={e.images?.message}>
            <Input type="number" min={0} inputMode="numeric" placeholder="0" error={e.images} {...register("images")} />
          </Field>
          <Field label="Jumlah token" error={e.tokens?.message}>
            <Input type="number" min={0} inputMode="numeric" placeholder="0" error={e.tokens} {...register("tokens")} />
          </Field>
        </div>
        <Field label="Alasan (wajib)" hint="User bisa membaca alasan ini di riwayat pemakaiannya." error={e.note?.message}>
          <Textarea rows={2} error={e.note} {...register("note")} />
        </Field>
      </form>
    </Modal>
  );
}

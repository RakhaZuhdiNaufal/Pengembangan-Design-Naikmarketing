import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useBlocker } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { adminApi } from "@/api/admin";
import { errorMessage } from "@/api/client";
import { toast } from "@/stores/toastStore";
import { applyServerErrors } from "@/lib/forms";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Card, CardHeader } from "@/components/ui/Card";
import { Field, Input, Toggle } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { ErrorState, LoadingState } from "@/components/ui/States";
import { rupiah } from "@/lib/format";
import { PendingCard } from "./PendingFields";

// Backend menyimpan nilai ini, tapi /public/settings belum mengirimnya ke frontend user
const NOT_SENT = "Tersimpan, tapi belum dipakai frontend user versi terbaru.";

// Aturan sama dengan settingsSchema di backend (services/settings.js)
const url = z.string().trim().max(500).refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), "Harus berupa URL yang valid (http/https).");
const color = z.string().trim().refine((v) => v === "" || /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(v), "Warna harus kode hex, mis. #ef4444.");

const schema = z.object({
  brandName: z.string().trim().min(2, "Nama brand minimal 2 karakter.").max(60, "Nama brand maksimal 60 karakter."),
  tagline: z.string().trim().max(120, "Tagline maksimal 120 karakter."),
  logoUrl: z.string().trim().max(500).refine((v) => v === "" || v.startsWith("/") || /^https?:\/\/\S+$/i.test(v), "Harus path (/...) atau URL http/https."),
  accentColor: color,
  bgColor: color,
  chatgptUrl: url,
  gptUrl: url,
  instagramUrl: url,
  instagramHandle: z.string().trim().max(60),
  facebookUrl: url,
  facebookHandle: z.string().trim().max(60),
  showResellerTier: z.boolean(),
  affiliatePerSignup: z.coerce.number({ invalid_type_error: "Komisi wajib diisi." }).int("Komisi harus bilangan bulat.").min(0).max(1_000_000_000),
});

function ColorInput({ label, hint, error, value, register, name, setValue }) {
  const valid = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value || "");
  return (
    <Field label={label} hint={hint} error={error}>
      <div className="flex gap-2">
        <input
          type="color"
          aria-label={`Pilih ${label.toLowerCase()}`}
          value={valid && value.length === 7 ? value : "#1f108e"}
          onChange={(e) => setValue(name, e.target.value, { shouldDirty: true, shouldValidate: true })}
          className="h-9 w-11 shrink-0 cursor-pointer rounded-lg border border-border bg-bg-deep p-1"
        />
        <Input placeholder="Kosong = bawaan" error={error} {...register(name)} />
      </div>
    </Field>
  );
}

export function GeneralSettingsPage() {
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ["admin", "settings"], queryFn: adminApi.settings });
  const { register, handleSubmit, formState, reset, setError, setValue, watch } = useForm({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (query.data) reset(query.data);
  }, [query.data, reset]);

  const save = useMutation({
    mutationFn: adminApi.updateSettings,
    onSuccess: (data) => {
      qc.setQueryData(["admin", "settings"], data);
      reset(data);
      toast.success("Pengaturan disimpan.");
    },
    onError: (err) => applyServerErrors(err, setError),
  });

  // Cegah perubahan hilang saat pindah halaman (kecuali sesi berakhir ke /login)
  const blocker = useBlocker(({ currentLocation: from, nextLocation: to }) => formState.isDirty && to.pathname !== from.pathname && to.pathname !== "/login");

  // Kirim hanya field yang berubah
  const onSubmit = (values) => {
    const changed = Object.fromEntries(Object.keys(formState.dirtyFields).map((k) => [k, values[k]]));
    if (!Object.keys(changed).length) return toast.success("Tidak ada perubahan.");
    save.mutate(changed);
  };

  if (query.isLoading) return <LoadingState />;
  if (query.isError) return <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />;

  const e = formState.errors;
  const commission = Number(watch("affiliatePerSignup")) || 0;
  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-mut">Brand dan sosial media langsung dipakai frontend user setelah halamannya dimuat ulang.</p>
        <div className="flex gap-2">
          <Button variant="secondary" disabled={!formState.isDirty || save.isPending} onClick={() => reset(query.data)}>
            Batalkan perubahan
          </Button>
          <Button type="submit" loading={save.isPending} disabled={!formState.isDirty}>
            Simpan
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Brand" />
          <div className="space-y-4 px-5 py-4">
            <Field label="Nama aplikasi" error={e.brandName?.message}>
              <Input error={e.brandName} {...register("brandName")} />
            </Field>
            <Field label="Tagline" error={e.tagline?.message}>
              <Input error={e.tagline} {...register("tagline")} />
            </Field>
            <Field label="Logo" hint="Path di frontend user (/landing/brand/logo.png) atau URL gambar." error={e.logoUrl?.message}>
              <Input error={e.logoUrl} {...register("logoUrl")} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <ColorInput label="Warna aksen" name="accentColor" value={watch("accentColor")} error={e.accentColor?.message} register={register} setValue={setValue} />
              <ColorInput label="Warna latar" hint={NOT_SENT} name="bgColor" value={watch("bgColor")} error={e.bgColor?.message} register={register} setValue={setValue} />
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Sosial media" />
          <div className="space-y-4 px-5 py-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <Field label="URL Instagram" error={e.instagramUrl?.message}>
                <Input error={e.instagramUrl} {...register("instagramUrl")} />
              </Field>
              <Field label="Handle Instagram" error={e.instagramHandle?.message}>
                <Input error={e.instagramHandle} {...register("instagramHandle")} />
              </Field>
              <Field label="URL Facebook" error={e.facebookUrl?.message}>
                <Input error={e.facebookUrl} {...register("facebookUrl")} />
              </Field>
              <Field label="Nama Facebook" error={e.facebookHandle?.message}>
                <Input error={e.facebookHandle} {...register("facebookHandle")} />
              </Field>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Tautan ChatGPT" description={NOT_SENT} />
          <div className="space-y-4 px-5 py-4">
            <Field label="URL ChatGPT" error={e.chatgptUrl?.message}>
              <Input error={e.chatgptUrl} {...register("chatgptUrl")} />
            </Field>
            <Field label="URL Custom GPT (opsional)" error={e.gptUrl?.message}>
              <Input error={e.gptUrl} {...register("gptUrl")} />
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader title="Affiliate & reseller" />
          <div className="space-y-4 px-5 py-4">
            <Field label="Komisi affiliate per pembelian (Rp)" hint={rupiah(commission)} error={e.affiliatePerSignup?.message}>
              <Input type="number" min={0} step={1000} inputMode="numeric" error={e.affiliatePerSignup} {...register("affiliatePerSignup")} />
            </Field>
            <Toggle label="Tampilkan paket reseller" description={NOT_SENT} {...register("showResellerTier")} />
          </div>
        </Card>

        <PendingCard
          title="Akses & kontak"
          description="Menunggu endpoint dari backend."
          fields={[
            ["Mode maintenance", "Tutup sementara aplikasi user. Halamannya sudah ada di frontend user.", "toggle"],
            ["Buka pendaftaran", "Izinkan akun baru mendaftar.", "toggle"],
            ["Kontak dukungan", "WhatsApp atau email"],
            ["Favicon"],
            ["Plan default pendaftar baru"],
          ]}
        />
      </div>

      <ConfirmDialog
        open={blocker.state === "blocked"}
        title="Buang perubahan?"
        message="Ada perubahan pengaturan yang belum disimpan."
        confirmLabel="Buang perubahan"
        onConfirm={() => blocker.proceed?.()}
        onClose={() => blocker.reset?.()}
      />
    </form>
  );
}

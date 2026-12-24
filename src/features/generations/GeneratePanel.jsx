import { useRef, useState } from "react";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { ImagePlus, Loader2, Lock, Sparkles } from "lucide-react";
import { newIdempotencyKey } from "../../api/client.js";
import { queryClient } from "../../api/queryClient.js";
import { createGeneration, getUsageEstimate, uploadPhoto } from "../../api/studio.js";
import { ErrorText, QueryView } from "../../components/feedback.jsx";
import { generationOptions, generationType, sizeForRatio, usePlanAccess } from "../../hooks/usePlanAccess.js";
import { refreshQuota } from "../../hooks/useQuota.js";
import { number } from "../../lib/format.js";
import { useUiStore } from "../../stores/uiStore.js";
import GenerationResult from "./GenerationResult.jsx";

const QUALITIES = { low: "Rendah", medium: "Sedang", high: "Tinggi" };
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTO = 10 * 1024 * 1024;
const UPGRADE_CODES = ["PLAN_REQUIRED", "QUOTA_EXCEEDED", "DAILY_LIMIT_REACHED"];

function Choice({ label, value, options, allowed, onChange, onLocked }) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-3">
      <span className="block w-14 shrink-0 text-xs font-semibold text-text-mut">{label}</span>
      <div className="grid flex-1 grid-flow-col auto-cols-fr gap-1.5">
        {options.map(([id, text]) => {
          const locked = !allowed.includes(id);
          return (
            <button
              key={id}
              type="button"
              aria-pressed={value === id}
              aria-label={locked ? `${text}, terkunci` : text}
              onClick={() => (locked ? onLocked(text) : onChange(id))}
              className={`inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg border px-1 py-2 text-xs font-semibold transition-colors ${
                value === id ? "border-transparent bg-accent-sm text-accent" : `border-border hover:bg-bg-elev ${locked ? "text-text-mut" : "text-text"}`
              }`}
            >
              {locked && <Lock className="w-3 h-3 shrink-0" />} {text}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Form({ plan, row, type, input, disabled, sidebar }) {
  const { openUpgrade, setActiveGeneration } = useUiStore();
  const [picked, setPicked] = useState({ n: 1, quality: "medium" });
  const [photo, setPhoto] = useState(null);
  const [photoError, setPhotoError] = useState("");
  const attempt = useRef(null);

  const isText = type === "text";
  const allowed = generationOptions(plan, row);
  const quality = allowed.qualities.includes(picked.quality) ? picked.quality : allowed.qualities.at(-1);
  // Selama belum dipilih di sini, rasio mengikuti isian form (mis. "4:5 (Feed)").
  const formRatio = (input.ratio ?? input.aspectRatio ?? input.image_ratio)?.split(" ")[0];
  const ratio = [picked.ratio, formRatio].find((x) => allowed.ratios.includes(x)) ?? allowed.ratios[0];
  const n = Math.min(picked.n, allowed.maxImages);
  const pick = (key) => (value) => setPicked((p) => ({ ...p, [key]: value }));
  const onLocked = (text) => openUpgrade(`Pilihan "${text}" tidak termasuk plan ${plan.name}.`);

  const params = isText
    ? { service: row.slug, type }
    : { service: row.slug, type, quality, size: sizeForRatio(ratio), n };
  const estimate = useQuery({
    queryKey: ["usage", "estimate", params],
    queryFn: () => getUsageEstimate(params),
    placeholderData: keepPreviousData,
  });

  const generate = useMutation({
    meta: { inlineError: true },
    mutationFn: async () => {
      const options = isText ? {} : { n, quality, aspect_ratio: ratio };
      // Kunci sama selama isian sama: kirim ulang setelah koneksi putus tidak
      // memotong kuota dua kali.
      const signature = JSON.stringify([row.slug, type, input, options, photo?.name, photo?.lastModified]);
      if (attempt.current?.signature !== signature)
        attempt.current = { signature, key: newIdempotencyKey() };
      const { key } = attempt.current;
      const upload_ids = type === "image_edit" ? [await uploadPhoto(photo)] : [];
      // Dimuat saat dipakai: penyusun prompt semua mode cukup besar.
      const { promptsFor } = await import("../studio/prompts/promptsFor.js");
      const prompts = type === "image" ? promptsFor(row.slug, input, n) : [];
      return createGeneration({ service: row.slug, type, input, prompts, upload_ids, options }, key);
    },
    onSuccess: ({ id }) => {
      attempt.current = null;
      setActiveGeneration(row.slug, id);
      refreshQuota();
      queryClient.invalidateQueries({ queryKey: ["generations"] });
    },
    onError: (error) => {
      if (error.status) attempt.current = null;
      if (UPGRADE_CODES.includes(error.code)) openUpgrade(error.message);
    },
  });

  const onPhoto = (e) => {
    const file = e.target.files[0];
    const valid = file && PHOTO_TYPES.includes(file.type) && file.size <= MAX_PHOTO;
    setPhoto(valid ? file : null);
    setPhotoError(file && !valid ? "Foto harus JPG, PNG, atau WebP, maksimal 10 MB." : "");
  };

  const needsPhoto = type === "image_edit" && !photo;
  const insufficient = estimate.data?.sufficient === false;

  return (
    <div className={sidebar ? "contents" : "space-y-4"}>
      {type === "image_edit" && (
        <div>
          <label className={`flex items-center gap-3 rounded-lg border border-dashed border-[var(--border-strong)] px-3 ${sidebar ? "flex-col py-6 text-center" : "py-3"} text-xs text-text cursor-pointer hover:border-accent focus-within:border-accent`}>
            <ImagePlus className="w-5 h-5 text-accent shrink-0" />
            <span className={`min-w-0 max-w-full ${photo ? "truncate" : ""}`}>{photo ? photo.name : "Unggah foto produk (JPG/PNG/WebP, maks 10 MB)"}</span>
            <input type="file" accept={PHOTO_TYPES.join(",")} onChange={onPhoto} className="sr-only" />
          </label>
          {photoError && <p role="alert" className="mt-1.5 text-xs text-red-600 dark:text-red-400">{photoError}</p>}
        </div>
      )}

      {!isText && (
        <div className="space-y-2.5">
          <Choice label="Jumlah" value={n} options={[1, 2, 3, 4].map((x) => [x, String(x)])} allowed={[1, 2, 3, 4].filter((x) => x <= allowed.maxImages)} onChange={pick("n")} onLocked={(t) => onLocked(`${t} gambar`)} />
          <Choice label="Kualitas" value={quality} options={Object.entries(QUALITIES)} allowed={allowed.qualities} onChange={pick("quality")} onLocked={onLocked} />
          <Choice label="Ukuran" value={ratio} options={["1:1", "4:5", "9:16", "16:9"].map((x) => [x, x])} allowed={allowed.ratios} onChange={pick("ratio")} onLocked={onLocked} />
        </div>
      )}

      {insufficient ? (
        <ErrorText>{estimate.data.reason ?? "Kuota tidak cukup untuk pilihan ini."}</ErrorText>
      ) : (
        <ErrorText>{generate.error?.message}</ErrorText>
      )}

      <div className={sidebar ? "order-1 sticky -bottom-px z-10 -mx-5 mt-auto space-y-2 border-t border-border bg-bg-panel px-5 py-3 text-center" : "flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4"}>
        <p className="text-xs text-text-mut">
          {estimate.data ? `Perkiraan: ${number(estimate.data.images)} gambar · ${number(estimate.data.tokens)} token` : estimate.isError ? "Perkiraan kuota belum bisa dihitung." : "Menghitung perkiraan…"}
        </p>
        <button
          type="button"
          onClick={() => generate.mutate()}
          disabled={disabled || generate.isPending || insufficient || needsPhoto}
          className={`btn-primary disabled:opacity-50 disabled:cursor-not-allowed ${sidebar ? "w-full" : ""}`}
        >
          {generate.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {isText ? "Generate Teks" : "Generate Gambar"}
        </button>
      </div>
    </div>
  );
}

// sidebar: isinya melebur ke kolom flex milik StudioApp (contents), supaya tombolnya
// bisa menempel di dasar kolom, di bawah Output Prompt. Hasilnya tampil di area besar.
export default function GeneratePanel({ service, input, disabled = false, sidebar = false }) {
  const { plan, services, missing } = usePlanAccess();
  const activeId = useUiStore((s) => s.activeGenerations[service]);
  const row = services?.find((s) => s.slug === service);
  const type = row && generationType(row, input);
  if (missing) return <div className={sidebar ? "contents" : ""}><QueryView query={missing} /></div>;
  if (!type) return null;

  return (
    <section aria-label="Generate dengan AI" className={sidebar ? "contents" : "bg-bg-panel rounded-xl border border-border shadow-sm p-4 space-y-4"}>
      {/* Di sidebar, tab "Generate AI" sudah jadi judulnya. */}
      <div className={sidebar ? "hidden" : "flex items-center gap-2"}>
        <div className="w-7 h-7 rounded-md bg-accent-sm flex items-center justify-center shrink-0">
          <Sparkles className="w-3.5 h-3.5 text-accent" />
        </div>
        <h2 className="text-sm font-semibold text-text">Generate dengan AI</h2>
      </div>
      <Form key={`${service}-${type}`} plan={plan} row={row} type={type} input={input} disabled={disabled} sidebar={sidebar} />
      {!sidebar && activeId && <GenerationResult id={activeId} service={service} />}
    </section>
  );
}

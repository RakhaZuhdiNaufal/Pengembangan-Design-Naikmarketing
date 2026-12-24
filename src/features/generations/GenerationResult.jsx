import { useMutation } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Download, Loader2, RefreshCw } from "lucide-react";
import { downloadFile } from "../../api/client.js";
import { queryClient } from "../../api/queryClient.js";
import { cancelGeneration, regenerate } from "../../api/studio.js";
import CopyButton from "../../components/CopyButton.jsx";
import { ErrorText, Loading } from "../../components/feedback.jsx";
import { useGenerationStatus } from "../../hooks/useGenerationStatus.js";
import { refreshQuota } from "../../hooks/useQuota.js";
import { useUiStore } from "../../stores/uiStore.js";

const EXTENSION = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export function useRegenerate(onCreated) {
  return useMutation({
    mutationFn: regenerate,
    onSuccess: (created) => {
      refreshQuota();
      queryClient.invalidateQueries({ queryKey: ["generations"] });
      onCreated(created.id);
    },
  });
}

export function DownloadButton({ generation, asset, index = 0 }) {
  const extension = asset.kind === "text" ? "txt" : (EXTENSION[asset.mime] ?? "png");
  const download = useMutation({
    mutationFn: () =>
      downloadFile(
        `/generations/${generation.id}/assets/${asset.id}/download`,
        `${generation.service}-${index + 1}.${extension}`,
      ),
  });
  return (
    <button type="button" onClick={() => download.mutate()} disabled={download.isPending} className="btn-ghost disabled:opacity-50">
      {download.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />} Unduh
    </button>
  );
}

export function Assets({ generation, large = false }) {
  const grid = generation.assets.length > 1 || !large ? "grid grid-cols-2 gap-3" : "";
  return (
    <div className={generation.type === "text" ? "" : grid}>
      {generation.assets.map((asset, i) => (
        <div key={asset.id} className="space-y-2 min-w-0">
          {asset.kind === "text" ? (
            <pre className="codeblock whitespace-pre-wrap !p-3 text-xs">{asset.text_content}</pre>
          ) : (
            <img src={asset.url} alt={`Hasil ${i + 1}`} loading="lazy" className="w-full rounded-lg border border-border" />
          )}
          <div className="flex flex-wrap gap-2">
            {asset.kind === "text" && <CopyButton getText={() => asset.text_content} label="Salin teks" />}
            <DownloadButton generation={generation} asset={asset} index={i} />
          </div>
        </div>
      ))}
    </div>
  );
}

const PROBLEM = {
  failed: "Gambar gagal dibuat. Kuotamu sudah dikembalikan.",
  rejected: "Isian melanggar kebijakan konten. Ubah isiannya lalu coba lagi. Kuotamu sudah dikembalikan.",
  cancelled: "Dibatalkan. Kuotamu sudah dikembalikan.",
};

export default function GenerationResult({ id, service, onCreated, large }) {
  const setActiveGeneration = useUiStore((s) => s.setActiveGeneration);
  const { data, error, timedOut, keepWaiting, refetch } = useGenerationStatus(id);
  const again = useRegenerate(onCreated ?? ((next) => setActiveGeneration(service, next)));
  const cancel = useMutation({
    mutationFn: () => cancelGeneration(id),
    onSettled: () => {
      refetch();
      refreshQuota();
    },
  });

  if (error) return <ErrorText>{error.message}</ErrorText>;
  if (!data) return <Loading />;

  const repeat = (label) => (
    <button type="button" onClick={() => again.mutate(id)} disabled={again.isPending} className="btn-ghost disabled:opacity-50">
      <RefreshCw className="w-3.5 h-3.5" /> {label}
    </button>
  );

  if (data.status === "succeeded")
    return (
      <div className="border-t border-border pt-4 space-y-3">
        <Assets generation={data} large={large} />
        <div className="flex flex-wrap gap-2">
          {repeat("Buat ulang")}
          <Link to={`/app/gallery/${id}`} className="btn-ghost">Lihat detail</Link>
        </div>
      </div>
    );

  if (PROBLEM[data.status])
    return (
      <div className="border-t border-border pt-4 space-y-3">
        <ErrorText>{data.error?.message ?? PROBLEM[data.status]}</ErrorText>
        {data.status !== "rejected" && repeat("Coba lagi")}
      </div>
    );

  if (timedOut)
    return (
      <div className="border-t border-border pt-4 space-y-3 text-xs text-text-mut">
        <p>Prosesnya lebih lama dari biasanya. Hasilnya tetap akan masuk ke galeri.</p>
        <button type="button" onClick={keepWaiting} className="btn-ghost">Cek lagi</button>
      </div>
    );

  return (
    <div role="status" className="border-t border-border pt-4 flex items-center justify-between gap-3 text-xs text-text">
      <span className="flex items-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-accent" />
        {data.status === "queued" ? "Menunggu antrean…" : data.type === "text" ? "Sedang menulis…" : "Sedang membuat gambar…"}
      </span>
      {data.status === "queued" && (
        <button type="button" onClick={() => cancel.mutate()} disabled={cancel.isPending} className="btn-ghost disabled:opacity-50">Batalkan</button>
      )}
    </div>
  );
}

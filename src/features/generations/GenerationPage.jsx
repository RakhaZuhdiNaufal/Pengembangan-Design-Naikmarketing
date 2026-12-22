import { useMutation } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { queryClient } from "../../api/queryClient.js";
import { deleteGeneration } from "../../api/studio.js";
import ConfirmButton from "../../components/ConfirmButton.jsx";
import CopyButton from "../../components/CopyButton.jsx";
import { Card, Page, QueryView, StatusBadge } from "../../components/feedback.jsx";
import { isFinal, useGenerationStatus } from "../../hooks/useGenerationStatus.js";
import { dateTime, number } from "../../lib/format.js";
import { LABEL_OF } from "../studio/data/services.js";
import GenerationResult, { Assets, useRegenerate } from "./GenerationResult.jsx";

const QUALITY = { low: "Rendah", medium: "Sedang", high: "Tinggi" };

export default function GenerationPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const query = useGenerationStatus(id);
  const openCreated = (next) => navigate(`/app/gallery/${next}`);
  const again = useRegenerate(openCreated);
  const remove = useMutation({
    mutationFn: () => deleteGeneration(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["generations"] });
      navigate("/app/gallery", { replace: true });
    },
  });

  return (
    <QueryView query={query}>
      {(g) => (
        <Page
          title={LABEL_OF[g.service] ?? g.service}
          desc={dateTime(g.created_at)}
          actions={
            <>
              <Link to="/app/gallery" className="btn-ghost">Kembali</Link>
              {isFinal(g.status) && (
                <>
                  <button type="button" onClick={() => again.mutate(id)} disabled={again.isPending} className="btn-ghost disabled:opacity-50">
                    <RefreshCw className="w-3.5 h-3.5" /> Buat ulang
                  </button>
                  <ConfirmButton onConfirm={() => remove.mutate()} disabled={remove.isPending} confirmLabel="Yakin hapus?">Hapus</ConfirmButton>
                </>
              )}
            </>
          }
        >
          <div className="grid gap-5 lg:grid-cols-[3fr_2fr] items-start">
            <Card>{g.status === "succeeded" ? <Assets generation={g} large /> : <GenerationResult id={id} service={g.service} onCreated={openCreated} />}</Card>
            <div className="space-y-5 min-w-0">
              <Card title="Parameter">
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13px]">
                  <dt className="text-text-mut">Status</dt>
                  <dd><StatusBadge status={g.status} /></dd>
                  {g.type !== "text" && (
                    <>
                      <dt className="text-text-mut">Jumlah</dt>
                      <dd>{g.options.n}</dd>
                      <dt className="text-text-mut">Kualitas</dt>
                      <dd>{QUALITY[g.options.quality] ?? g.options.quality}</dd>
                      <dt className="text-text-mut">Rasio</dt>
                      <dd>{g.options.aspect_ratio}</dd>
                    </>
                  )}
                  <dt className="text-text-mut">Token</dt>
                  <dd>{number(g.total_tokens ?? g.tokens_estimated)}</dd>
                </dl>
              </Card>
              <Card title="Prompt">
                <pre className="codeblock whitespace-pre-wrap !p-3 text-[11px] max-h-72 overflow-auto mb-3">{g.prompt}</pre>
                <CopyButton getText={() => g.prompt} label="Salin prompt" />
              </Card>
            </div>
          </div>
        </Page>
      )}
    </QueryView>
  );
}

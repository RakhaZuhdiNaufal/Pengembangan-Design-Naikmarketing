import { useState } from "react";
import { Card, EmptyState, Page } from "../../components/feedback.jsx";
import { usePlanAccess } from "../../hooks/usePlanAccess.js";
import GeneratePanel from "./GeneratePanel.jsx";

const MAX_PROMPT = 2000;

export default function GeneratePage() {
  const [prompt, setPrompt] = useState("");
  const { accessOf } = usePlanAccess();
  if (accessOf("generate") !== "open") return <EmptyState title="Generate Gambar sedang tidak tersedia" />;

  return (
    <Page title="Generate Gambar" desc="Tulis gambar yang kamu mau, lalu AI yang membuatnya.">
      <div className="space-y-5">
        <Card title="Deskripsi gambar">
          <textarea
            aria-label="Deskripsi gambar"
            rows={6}
            maxLength={MAX_PROMPT}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Contoh: foto produk botol serum di atas batu marmer, cahaya pagi, latar krem"
            className="w-full resize-y rounded-lg border border-border bg-bg px-3 py-2.5 text-sm text-text placeholder:text-text-dim focus:border-accent focus:outline-none"
          />
          <p className="mt-1 text-right text-[11px] text-text-dim">{prompt.length}/{MAX_PROMPT}</p>
        </Card>
        <GeneratePanel service="generate" input={{ prompt: prompt.trim() }} disabled={!prompt.trim()} />
      </div>
    </Page>
  );
}

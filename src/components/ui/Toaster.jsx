import { CheckCircle2, AlertTriangle, X } from "lucide-react";
import clsx from "clsx";
import { useToastStore } from "@/stores/toastStore";

export function Toaster() {
  const { toasts, dismiss } = useToastStore();
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-80 flex-col gap-2" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="pointer-events-auto flex animate-slide-up items-start gap-3 rounded-lg border border-border bg-bg-panel p-3 shadow-panel">
          {t.tone === "ok" ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-bad" />}
          <p className={clsx("flex-1 text-sm text-text")}>{t.message}</p>
          <button type="button" onClick={() => dismiss(t.id)} className="text-text-dim hover:text-text" aria-label="Tutup">
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

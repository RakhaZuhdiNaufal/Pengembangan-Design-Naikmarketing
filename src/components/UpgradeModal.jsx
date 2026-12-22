import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import { useUiStore } from "../stores/uiStore.js";

export default function UpgradeModal() {
  const { upgradeReason, closeUpgrade } = useUiStore();

  useEffect(() => {
    if (!upgradeReason) return;
    const onKey = (e) => e.key === "Escape" && closeUpgrade();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [upgradeReason, closeUpgrade]);

  if (!upgradeReason) return null;
  return (
    <div className="fixed inset-0 z-[100] bg-black/70 flex items-center justify-center p-4" onClick={closeUpgrade}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upgrade-title"
        className="surface w-full max-w-sm p-6 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <Lock className="w-7 h-7 text-accent mx-auto" />
        <h2 id="upgrade-title" className="mt-3 text-lg font-bold text-text font-headline">Upgrade plan</h2>
        <p className="mt-2 text-sm text-text-mut">{upgradeReason}</p>
        <div className="mt-5 flex justify-center gap-2">
          <button type="button" onClick={closeUpgrade} className="btn-ghost">Nanti</button>
          <Link to="/pricing" onClick={closeUpgrade} autoFocus className="btn-primary">Lihat plan</Link>
        </div>
      </div>
    </div>
  );
}

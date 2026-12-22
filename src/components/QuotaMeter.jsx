import { Link } from "react-router-dom";
import { useQuota } from "../hooks/useQuota.js";
import { number } from "../lib/format.js";

function Bar({ label, left, total, ratio }) {
  return (
    <div>
      <div className="flex justify-between gap-2 text-[11px] text-text-mut mb-1">
        <span>{label}</span>
        <span className="font-semibold text-text">{number(left)} / {number(total)}</span>
      </div>
      <div role="progressbar" aria-label={`Sisa ${label}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(ratio * 100)} className="h-1.5 rounded-full bg-bg-elev overflow-hidden">
        <div className={`h-full rounded-full ${ratio < 0.2 ? "bg-red-500" : "bg-accent"}`} style={{ width: `${ratio * 100}%` }} />
      </div>
    </div>
  );
}

export default function QuotaMeter() {
  const { data: quota } = useQuota();
  if (!quota) return null;
  return (
    <div className="rounded-lg border border-border bg-bg-deep p-3 space-y-2.5">
      <Bar label="Gambar" left={quota.images_left} total={quota.image_quota} ratio={quota.imageRatio} />
      <Bar label="Token" left={quota.tokens_left} total={quota.token_quota} ratio={quota.tokenRatio} />
      <p className="text-[11px] text-text-mut">Hari ini: sisa {number(quota.daily_images_left)} gambar</p>
      {quota.isLow && (
        <p role="status" className="text-[11px] font-semibold text-red-600 dark:text-red-400">
          Kuota hampir habis. <Link to="/pricing" className="underline">Upgrade</Link>
        </p>
      )}
    </div>
  );
}

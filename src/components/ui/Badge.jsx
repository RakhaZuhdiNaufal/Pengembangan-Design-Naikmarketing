import clsx from "clsx";

const TONES = {
  ok: "bg-ok/15 text-ok",
  warn: "bg-warn/15 text-warn",
  bad: "bg-bad/15 text-bad",
  info: "bg-accent-sm text-accent",
  neutral: "bg-bg-elev text-text-mut",
};

export function Badge({ tone = "neutral", children }) {
  return (
    <span className={clsx("inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", TONES[tone])}>
      {children}
    </span>
  );
}

// Badge dari peta label (lib/labels.js)
export function StatusBadge({ map, value }) {
  const s = map[value];
  return <Badge tone={s?.tone}>{s?.label ?? value ?? "-"}</Badge>;
}

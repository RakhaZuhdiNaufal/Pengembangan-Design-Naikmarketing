import clsx from "clsx";

export function Card({ className, children }) {
  return <div className={clsx("rounded-xl border border-border bg-bg-panel", className)}>{children}</div>;
}

export function CardHeader({ title, description, action }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
      <div>
        <h2 className="text-sm font-semibold text-text">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-text-dim">{description}</p>}
      </div>
      {action}
    </div>
  );
}

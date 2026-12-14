import clsx from "clsx";

// Filter status berbentuk segmented control
export function FilterTabs({ value, onChange, options }) {
  return (
    <div className="flex flex-wrap gap-1 rounded-lg border border-border bg-bg-deep p-1">
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          className={clsx(
            "rounded-md px-3 py-1 text-xs font-medium transition-colors",
            value === v ? "bg-bg-panel text-accent shadow-sm" : "text-text-dim hover:text-text",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

import { forwardRef } from "react";
import clsx from "clsx";

const control =
  "w-full rounded-lg border bg-bg-deep px-3 text-sm text-text placeholder:text-text-dim transition-[border-color,box-shadow] focus:border-accent focus:outline-none focus:ring-[3px] focus:ring-accent-sm disabled:opacity-60";

export function Field({ label, hint, error, children, className }) {
  return (
    <label className={clsx("block", className)}>
      {label && <span className="mb-1.5 block text-xs font-medium text-text-mut">{label}</span>}
      {children}
      {error ? <span className="mt-1 block text-xs text-bad">{error}</span> : hint && <span className="mt-1 block text-xs text-text-dim">{hint}</span>}
    </label>
  );
}

export const Input = forwardRef(function Input({ error, className, ...props }, ref) {
  return <input ref={ref} className={clsx(control, "h-9", error ? "border-bad" : "border-border", className)} {...props} />;
});

export const Textarea = forwardRef(function Textarea({ error, className, ...props }, ref) {
  return <textarea ref={ref} rows={3} className={clsx(control, "py-2", error ? "border-bad" : "border-border", className)} {...props} />;
});

export const Select = forwardRef(function Select({ error, className, children, ...props }, ref) {
  return (
    <select ref={ref} className={clsx(control, "h-9 pr-8", error ? "border-bad" : "border-border", className)} {...props}>
      {children}
    </select>
  );
});

export const Toggle = forwardRef(function Toggle({ label, description, className, ...props }, ref) {
  return (
    <label className={clsx("flex cursor-pointer items-start gap-3", className)}>
      <input ref={ref} type="checkbox" className="peer sr-only" {...props} />
      <span className="relative mt-0.5 h-5 w-9 shrink-0 rounded-full bg-bg-elev ring-1 ring-border transition-colors peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-4" />
      <span>
        <span className="block text-sm text-text">{label}</span>
        {description && <span className="block text-xs text-text-dim">{description}</span>}
      </span>
    </label>
  );
});

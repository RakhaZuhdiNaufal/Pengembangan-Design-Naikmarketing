import clsx from "clsx";
import { Loader2 } from "lucide-react";

const VARIANTS = {
  primary: "bg-accent text-white shadow-[0_4px_12px_-4px_var(--accent-soft)] hover:bg-accent-h hover:shadow-[0_6px_18px_-4px_var(--accent-soft)]",
  secondary: "border border-border text-text-mut hover:border-border-strong hover:bg-bg-elev hover:text-text",
  ghost: "text-text-mut hover:text-text hover:bg-bg-elev",
  danger: "bg-bad text-white hover:opacity-90",
};
const SIZES = { sm: "h-8 px-3 text-xs", md: "h-9 px-4 text-sm" };

export function Button({ variant = "primary", size = "md", loading, disabled, icon: Icon, className, children, ...props }) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={clsx(
        "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[3px] focus-visible:ring-accent-sm",
        "disabled:cursor-not-allowed disabled:opacity-50",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon && <Icon className="h-4 w-4" />}
      {children}
    </button>
  );
}

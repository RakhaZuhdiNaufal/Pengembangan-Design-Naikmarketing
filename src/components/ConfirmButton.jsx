import { useState } from "react";

// Dua klik untuk aksi yang tidak bisa dibatalkan.
export default function ConfirmButton({ onConfirm, confirmLabel = "Yakin?", children, className = "btn-ghost", ...rest }) {
  const [armed, setArmed] = useState(false);
  return (
    <button
      type="button"
      className={`${className} disabled:opacity-50 ${armed ? "!text-red-500 !border-red-500" : ""}`}
      onClick={() => {
        setArmed(!armed);
        if (armed) onConfirm();
      }}
      onBlur={() => setArmed(false)}
      {...rest}
    >
      {armed ? confirmLabel : children}
    </button>
  );
}

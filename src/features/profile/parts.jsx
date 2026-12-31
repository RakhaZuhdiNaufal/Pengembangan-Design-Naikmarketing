// Bagian tampilan yang dipakai bersama halaman Profil dan Pengaturan.
export function Field({ id, label, error, registration, ...rest }) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-text-mut mb-1.5">{label}</label>
      <input id={id} className="input" aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} {...rest} {...registration} />
      {error && <p id={`${id}-error`} className="mt-1 text-xs text-red-600 dark:text-red-400">{error.message}</p>}
    </div>
  );
}

export function Panel({ title, children }) {
  return (
    <section className="bg-bg-panel border border-border rounded-xl overflow-hidden">
      <h2 className="px-5 py-3.5 text-sm font-bold text-text font-headline border-b border-border">{title}</h2>
      <div className="divide-y divide-dashed divide-border">{children}</div>
    </section>
  );
}

export function Row({ label, action, children }) {
  return (
    <div className="flex items-center gap-4 px-5 py-3.5 text-sm">
      <div className="flex-1 min-w-0 grid gap-1 sm:grid-cols-[230px_1fr] sm:gap-4">
        <span className="text-text-mut">{label}</span>
        <span className="min-w-0 break-words text-text">{children}</span>
      </div>
      {action}
    </div>
  );
}

export function RowAction(props) {
  return <button type="button" className="shrink-0 text-[13px] font-semibold text-accent hover:underline" {...props} />;
}

export function RowSwitch({ label, checked, onChange, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative w-11 h-6 shrink-0 rounded-full transition-colors disabled:opacity-50 ${checked ? "bg-accent" : "bg-[var(--border-strong)]"}`}
    >
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${checked ? "translate-x-5" : ""}`} />
    </button>
  );
}

// Menembus padding halaman supaya garis di bawah judulnya selebar layar.
export function AccountPage({ icon: Icon, title, children }) {
  return (
    <div className="relative z-0 -m-5 lg:-m-8 xl:-m-10 pb-10">
      <p className="flex items-center gap-2 px-5 lg:px-8 xl:px-10 py-3.5 border-b border-border text-sm text-text-mut">
        Pengaturan <span className="text-text-dim">/</span>
        <span className="flex items-center gap-1.5 font-semibold text-text"><Icon className="w-4 h-4" /> {title}</span>
      </p>
      {children}
    </div>
  );
}

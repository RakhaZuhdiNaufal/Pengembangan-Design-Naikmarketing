import { PlugZap } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { Field, Input, Toggle } from "@/components/ui/Field";

// Pengaturan dari spesifikasi yang belum disediakan backend.
// Kolom sengaja kosong dan terkunci: tidak ada nilai karangan dan tidak bisa seolah-olah tersimpan.
export function PendingNotice({ children }) {
  return (
    <div role="note" className="mb-6 flex gap-3 rounded-xl border border-border bg-bg-panel px-5 py-4">
      <PlugZap className="mt-0.5 h-5 w-5 shrink-0 text-warn" />
      <div>
        <p className="text-sm font-medium text-text">Menunggu endpoint dari backend</p>
        <p className="mt-0.5 text-xs text-text-dim">{children}</p>
      </div>
    </div>
  );
}

// fields: [label, keterangan?, "toggle"?]
export function PendingCard({ title, description, fields }) {
  return (
    <Card>
      <CardHeader title={title} description={description} />
      <fieldset disabled className="space-y-4 px-5 py-4 opacity-60">
        {fields.map(([label, hint, type]) =>
          type === "toggle" ? (
            <Toggle key={label} label={label} description={hint} className="!cursor-not-allowed" />
          ) : (
            <Field key={label} label={label} hint={hint}>
              <Input placeholder="Belum tersedia" className="cursor-not-allowed" />
            </Field>
          ),
        )}
      </fieldset>
    </Card>
  );
}

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { FlaskConical } from "lucide-react";
import { getData } from "../client.js";

// Pengingat bahwa data ini tiruan, sekaligus pengganti kotak masuk email.
export default function DemoBadge() {
  const [open, setOpen] = useState(false);
  const { data: mails = [] } = useQuery({
    queryKey: ["mock-mails"],
    queryFn: () => getData("/__mock/mails"),
    enabled: open,
    staleTime: 0,
  });
  return (
    <div className="fixed bottom-4 right-4 z-[110] flex flex-col items-end gap-2">
      {open && (
        <div className="w-72 rounded-lg border border-border bg-bg-panel p-4 text-[13px] text-text shadow-lg">
          <p className="font-bold mb-2">Kotak masuk demo</p>
          {mails.length === 0 && <p className="text-text-mut">Belum ada email.</p>}
          {mails.map((m) => (
            <Link key={m.id} to={m.url} state={{ email: m.to }} onClick={() => setOpen(false)} className="block py-1.5 text-accent underline break-words">
              {m.subject} ({m.to})
            </Link>
          ))}
        </div>
      )}
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-3 py-1.5 text-[11px] font-bold text-black shadow-lg">
        <FlaskConical className="w-3.5 h-3.5" /> Mode demo
      </button>
    </div>
  );
}

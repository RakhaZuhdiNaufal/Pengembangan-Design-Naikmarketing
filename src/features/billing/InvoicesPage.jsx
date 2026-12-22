import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { getInvoices } from "../../api/billing.js";
import { EmptyState, Page, Pager, QueryView, StatusBadge } from "../../components/feedback.jsx";
import { date, rupiah } from "../../lib/format.js";

export default function InvoicesPage() {
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: ["invoices", page], queryFn: () => getInvoices({ page, limit: 10, sort: "-created_at" }) });
  return (
    <Page title="Invoice" actions={<Link to="/app/billing" className="btn-ghost">Kembali</Link>}>
      <QueryView query={query} isEmpty={(d) => d.items.length === 0} empty={<EmptyState title="Belum ada invoice">Invoice muncul setelah pembayaran berhasil.</EmptyState>}>
        {({ items, meta }) => (
          <>
            <ul className="bg-bg-panel border border-border rounded-lg divide-y divide-border">
              {items.map((inv) => (
                <li key={inv.id}>
                  <Link to={`/app/billing/invoices/${inv.id}`} className="flex flex-wrap items-center gap-3 px-4 py-3 text-[13px] hover:bg-bg-elev">
                    <span className="flex-1 min-w-[170px]">
                      <span className="block font-semibold text-text">{inv.invoice_number}</span>
                      <span className="block text-[11px] text-text-dim">{date(inv.issued_at)}</span>
                    </span>
                    <span className="font-semibold text-text">{rupiah(inv.total)}</span>
                    <StatusBadge status={inv.status} />
                  </Link>
                </li>
              ))}
            </ul>
            <Pager meta={meta} onPage={setPage} />
          </>
        )}
      </QueryView>
    </Page>
  );
}

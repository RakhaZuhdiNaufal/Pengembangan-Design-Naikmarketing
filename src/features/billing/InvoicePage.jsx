import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { Download } from "lucide-react";
import { getInvoice } from "../../api/billing.js";
import { downloadFile } from "../../api/client.js";
import { Card, Page, QueryView, StatusBadge } from "../../components/feedback.jsx";
import { date, rupiah } from "../../lib/format.js";

export default function InvoicePage() {
  const { id } = useParams();
  const query = useQuery({ queryKey: ["invoices", "detail", id], queryFn: () => getInvoice(id) });
  const pdf = useMutation({
    mutationFn: (inv) => downloadFile(`/billing/invoices/${id}/pdf`, `${inv.invoice_number.replaceAll("/", "-")}.pdf`),
  });
  return (
    <QueryView query={query}>
      {(inv) => (
        <Page
          title={inv.invoice_number}
          desc={`Terbit ${date(inv.issued_at)}`}
          actions={
            <>
              <Link to="/app/billing/invoices" className="btn-ghost">Kembali</Link>
              <button type="button" onClick={() => pdf.mutate(inv)} disabled={pdf.isPending} className="btn-primary disabled:opacity-50">
                <Download className="w-4 h-4" /> Unduh PDF
              </button>
            </>
          }
        >
          <Card className="max-w-xl text-[13px]">
            <div className="flex justify-between gap-3 mb-4 text-text-mut">
              <span>Order {inv.order_number}</span>
              <StatusBadge status={inv.status} />
            </div>
            {inv.items.map((item) => (
              <div key={item.name} className="flex justify-between border-t border-border py-3">
                <span>{item.name} × {item.quantity}</span>
                <span>{rupiah(item.price)}</span>
              </div>
            ))}
            <div className="flex justify-between border-t border-border pt-3 text-text-mut"><span>Subtotal</span><span>{rupiah(inv.subtotal)}</span></div>
            {inv.discount > 0 && (
              <div className="flex justify-between pt-1 text-text-mut"><span>Voucher {inv.voucher_code}</span><span>-{rupiah(inv.discount)}</span></div>
            )}
            <div className="flex justify-between py-1 text-text-mut"><span>Pajak</span><span>{rupiah(inv.tax)}</span></div>
            <div className="flex justify-between font-bold text-text text-base"><span>Total</span><span>{rupiah(inv.total)}</span></div>
          </Card>
        </Page>
      )}
    </QueryView>
  );
}

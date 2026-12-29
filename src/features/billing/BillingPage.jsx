import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { cancelOrder, getOrders, getSubscription } from "../../api/billing.js";
import { queryClient } from "../../api/queryClient.js";
import { getUsageHistory } from "../../api/studio.js";
import ConfirmButton from "../../components/ConfirmButton.jsx";
import QuotaMeter from "../../components/QuotaMeter.jsx";
import { Card, Page, Pager, QueryView, StatusBadge } from "../../components/feedback.jsx";
import { useQuota } from "../../hooks/useQuota.js";
import PaymentStatus from "./PaymentStatus.jsx";
import { date, dateTime, number, PERIOD_LABEL, rupiah } from "../../lib/format.js";

const LEDGER = { plan_grant: "Kuota plan", reserve: "Generate", settle: "Penyesuaian token", release: "Kuota dikembalikan", admin_adjust: "Penyesuaian admin", expire: "Kuota hangus" };
const signed = (n) => (n > 0 ? `+${number(n)}` : number(n));

function Orders() {
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: ["orders", page], queryFn: () => getOrders({ page, limit: 5, sort: "-created_at" }) });
  const cancel = useMutation({
    mutationFn: cancelOrder,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["orders"] }),
  });
  return (
    <Card title="Riwayat order">
      <QueryView query={query} isEmpty={(d) => d.items.length === 0} empty={<p className="text-[13px] text-text-mut">Belum ada order.</p>}>
        {({ items, meta }) => (
          <>
            <ul className="divide-y divide-border">
              {items.map((o) => (
                <li key={o.order_number} className="flex flex-wrap items-center gap-3 py-3 text-[13px]">
                  <div className="flex-1 min-w-[180px]">
                    <p className="font-semibold text-text">
                      {o.plan.name}, {rupiah(o.total)}
                      {o.discount > 0 && <span className="font-normal text-text-mut"> (voucher {o.voucher_code})</span>}
                    </p>
                    <p className="text-[11px] text-text-dim">{o.order_number} · {dateTime(o.created_at)}</p>
                  </div>
                  <StatusBadge status={o.status} />
                  {o.status === "pending" && (
                    <>
                      <Link to={`/app/billing?order_id=${encodeURIComponent(o.order_number)}`} className="btn-ghost">Cek status</Link>
                      <ConfirmButton onConfirm={() => cancel.mutate(o.order_number)} disabled={cancel.isPending} confirmLabel="Yakin batalkan?">Batalkan</ConfirmButton>
                    </>
                  )}
                </li>
              ))}
            </ul>
            <Pager meta={meta} onPage={setPage} />
          </>
        )}
      </QueryView>
    </Card>
  );
}

function UsageHistory() {
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: ["usage", "history", page], queryFn: () => getUsageHistory({ page, limit: 10, sort: "-created_at" }) });
  return (
    <Card title="Riwayat pemakaian">
      <QueryView query={query} isEmpty={(d) => d.items.length === 0} empty={<p className="text-[13px] text-text-mut">Belum ada pemakaian.</p>}>
        {({ items, meta }) => (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-[13px] text-left">
                <thead className="text-[11px] text-text-dim">
                  <tr><th className="py-2 pr-4">Waktu</th><th className="pr-4">Keterangan</th><th className="pr-4 text-right">Gambar</th><th className="text-right">Token</th></tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2 pr-4 whitespace-nowrap text-text-mut">{dateTime(l.created_at)}</td>
                      <td className="pr-4">{LEDGER[l.type] ?? l.type}{l.note && <span className="text-text-dim"> · {l.note}</span>}</td>
                      <td className="pr-4 text-right">{signed(l.images)}</td>
                      <td className="text-right">{signed(l.tokens)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager meta={meta} onPage={setPage} />
          </>
        )}
      </QueryView>
    </Card>
  );
}

export default function BillingPage() {
  const [params, setParams] = useSearchParams();
  const orderNumber = params.get("order_id"); // diisi setelah membayar, juga oleh Midtrans
  const subscription = useQuery({ queryKey: ["subscription"], queryFn: getSubscription });
  const usage = useQuota();
  return (
    <Page
      title="Plan & tagihan"
      actions={
        <>
          <Link to="/app/billing/invoices" className="btn-ghost">Invoice</Link>
          <Link to="/pricing" className="btn-primary">Ganti plan</Link>
        </>
      }
    >
      <div className="space-y-5">
        {orderNumber && <PaymentStatus key={orderNumber} orderNumber={orderNumber} onClose={() => setParams({}, { replace: true })} />}
        <div className="grid gap-5 md:grid-cols-2">
          <Card title="Plan aktif">
            <QueryView query={subscription}>
              {(s) => (
                <div className="space-y-2 text-[13px] text-text-mut">
                  <p className="flex items-center gap-2 text-xl font-bold text-text">{s.plan.name} <StatusBadge status={s.status} /></p>
                  <p>{s.plan.price ? `${rupiah(s.plan.price)} per ${PERIOD_LABEL[s.plan.billing_period]}` : "Gratis"}</p>
                  <p>Berlaku sampai {date(s.current_period_end)}</p>
                  {s.plan.price > 0 && <Link to={`/app/billing/checkout/${s.plan.slug}`} className="btn-ghost !inline-flex mt-2">Perpanjang</Link>}
                </div>
              )}
            </QueryView>
          </Card>
          <Card title="Sisa kuota">
            <QueryView query={usage}>
              {(quota) => (
                <>
                  <QuotaMeter />
                  <p className="mt-3 text-[13px] text-text-mut">Kuota diperbarui {date(quota.resets_at)}</p>
                </>
              )}
            </QueryView>
          </Card>
        </div>
        <Orders />
        <UsageHistory />
      </div>
    </Page>
  );
}

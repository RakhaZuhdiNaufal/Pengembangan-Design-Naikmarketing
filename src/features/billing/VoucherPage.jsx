import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { checkVoucher } from "../../api/billing.js";
import { getPlans } from "../../api/public.js";
import { Card, EmptyState, ErrorText, Page, QueryView } from "../../components/feedback.jsx";
import { rupiah } from "../../lib/format.js";

function VoucherForm({ plans }) {
  const [planSlug, setPlanSlug] = useState(plans[0].slug);
  const [code, setCode] = useState("");
  const check = useMutation({ mutationFn: () => checkVoucher(planSlug, code.trim().toUpperCase()), meta: { inlineError: true } });
  // Hasil lama tidak berlaku lagi begitu kode atau plan diganti.
  const change = (set) => (e) => {
    set(e.target.value);
    check.reset();
  };

  return (
    <Card className="max-w-md">
      <form
        noValidate
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          check.mutate();
        }}
      >
        <fieldset>
          <legend className="block text-xs font-semibold text-text-mut mb-1.5">Untuk plan</legend>
          <div className="space-y-2">
            {plans.map((p) => (
              <label key={p.slug} className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3.5 py-3 text-[13px] text-text ${p.slug === planSlug ? "border-accent" : "border-border"}`}>
                <input type="radio" name="plan" value={p.slug} checked={p.slug === planSlug} onChange={change(setPlanSlug)} className="accent-[var(--accent)]" />
                <span className="flex-1 font-semibold">{p.name}</span>
                {rupiah(p.price)}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor="voucher" className="block text-xs font-semibold text-text-mut mb-1.5">Kode voucher</label>
          <div className="flex gap-2">
            <input id="voucher" className="input uppercase" autoComplete="off" maxLength={30} value={code} onChange={change(setCode)} />
            <button type="submit" disabled={!code.trim() || check.isPending} className="btn-ghost shrink-0 disabled:opacity-50">
              {check.isPending ? "Mengecek…" : "Cek"}
            </button>
          </div>
        </div>
      </form>
      {check.isError && <div className="mt-4"><ErrorText>{check.error.message}</ErrorText></div>}
      {check.data && (
        <div role="status" className="mt-5 space-y-1.5 border-t border-border pt-4 text-[13px] text-text-mut">
          <div className="flex justify-between"><span>Harga</span><span>{rupiah(check.data.subtotal)}</span></div>
          <div className="flex justify-between"><span>Diskon voucher</span><span>-{rupiah(check.data.discount)}</span></div>
          <div className="flex justify-between text-base font-bold text-text"><span>Total</span><span>{rupiah(check.data.total)}</span></div>
          <Link to={`/app/billing/checkout/${planSlug}?voucher=${encodeURIComponent(check.data.voucher_code)}`} className="btn-primary w-full justify-center !mt-4">
            Pakai voucher
          </Link>
        </div>
      )}
    </Card>
  );
}

export default function VoucherPage() {
  const plans = useQuery({ queryKey: ["plans"], queryFn: getPlans });
  return (
    <Page title="Voucher">
      <QueryView query={plans}>
        {(list) => {
          const paid = list.filter((p) => p.price > 0);
          return paid.length ? <VoucherForm plans={paid} /> : <EmptyState title="Belum ada plan berbayar" />;
        }}
      </QueryView>
    </Page>
  );
}

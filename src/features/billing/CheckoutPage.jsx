import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Loader2, ShieldCheck } from "lucide-react";
import { checkVoucher, checkout } from "../../api/billing.js";
import { API_MOCK } from "../../api/client.js";
import { getPlans } from "../../api/public.js";
import { queryClient } from "../../api/queryClient.js";
import { Card, EmptyState, ErrorText, Page, QueryView } from "../../components/feedback.jsx";
import { CONFIG } from "../../config.js";
import { number, PERIOD_LABEL, rupiah } from "../../lib/format.js";

const SNAP_URL = {
  sandbox: "https://app.sandbox.midtrans.com/snap/snap.js",
  production: "https://app.midtrans.com/snap/snap.js",
};

function loadSnap() {
  if (window.snap) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SNAP_URL[CONFIG.midtransMode] ?? SNAP_URL.sandbox;
    script.setAttribute("data-client-key", CONFIG.midtransClientKey);
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      reject(new Error("Halaman pembayaran Midtrans gagal dimuat. Coba lagi."));
    };
    document.head.appendChild(script);
  });
}

const clean = (code) => code.trim().toUpperCase();

function VoucherField({ code, onCode, voucher, applied, onApply, onRemove }) {
  if (voucher.data)
    return (
      <div className="flex items-center justify-between gap-3 text-[13px]">
        <span className="text-text">Voucher <strong>{voucher.data.voucher_code}</strong> dipakai</span>
        <button type="button" onClick={onRemove} className="btn-ghost">Hapus</button>
      </div>
    );
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onApply();
      }}
    >
      <label htmlFor="voucher" className="block text-xs font-semibold text-text-mut mb-1.5">Kode voucher (opsional)</label>
      <div className="flex gap-2">
        <input id="voucher" className="input uppercase" autoComplete="off" maxLength={30} value={code} onChange={(e) => onCode(e.target.value)} />
        <button type="submit" disabled={!clean(code) || voucher.isFetching} className="btn-ghost shrink-0 disabled:opacity-50">
          {voucher.isFetching ? "Mengecek…" : "Pakai"}
        </button>
      </div>
      {voucher.isError && !voucher.isFetching && clean(code) === applied && <div className="mt-2"><ErrorText>{voucher.error.message}</ErrorText></div>}
    </form>
  );
}

export default function CheckoutPage() {
  // Mode demo tanpa kunci Midtrans: popup dilewati.
  const skipSnap = API_MOCK && !CONFIG.midtransClientKey;
  const { planSlug } = useParams();
  const navigate = useNavigate();
  const plans = useQuery({ queryKey: ["plans"], queryFn: getPlans });

  const [search] = useSearchParams();
  const [code, setCode] = useState(search.get("voucher") ?? "");
  const [applied, setApplied] = useState(clean(code));
  const voucher = useQuery({
    queryKey: ["voucher", planSlug, applied],
    queryFn: () => checkVoucher(planSlug, applied),
    enabled: !!applied,
    staleTime: 0,
    gcTime: 0,
  });
  const apply = () => (clean(code) === applied ? voucher.refetch() : setApplied(clean(code)));
  const remove = () => {
    setCode("");
    setApplied("");
  };

  const pay = useMutation({
    meta: { inlineError: true },
    mutationFn: async () => {
      if (!skipSnap && voucher.data?.total !== 0) await loadSnap();
      return checkout(planSlug, voucher.data?.voucher_code);
    },
    onSuccess: ({ order_number, snap_token, status }) => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      // Callback Snap hanya memindahkan halaman; status aslinya dibaca dari API.
      const finish = () => navigate(`/app/billing?order_id=${encodeURIComponent(order_number)}`, { replace: true });
      if (skipSnap || status === "paid") finish();
      else window.snap.pay(snap_token, { onSuccess: finish, onPending: finish, onError: finish, onClose: finish });
    },
  });

  // Kode yang sudah diketik tapi belum dicek tidak boleh terlewat diam-diam.
  const onPay = () => (clean(code) && clean(code) !== applied ? apply() : pay.mutate());

  return (
    <Page title="Checkout">
      <QueryView query={plans}>
        {(list) => {
          const plan = list.find((p) => p.slug === planSlug && p.price > 0);
          if (!plan)
            return (
              <EmptyState title="Plan tidak ditemukan">
                <Link to="/pricing" className="text-accent underline">Lihat daftar plan</Link>
              </EmptyState>
            );
          return (
            <Card className="max-w-md">
              <h2 className="text-xl font-bold text-text font-headline">Plan {plan.name}</h2>
              <p className="mt-1 text-[13px] text-text-mut">
                {number(plan.image_quota)} gambar dan {number(plan.token_quota)} token per {PERIOD_LABEL[plan.billing_period]}
              </p>
              <div className="mt-5 border-t border-border pt-4">
                <VoucherField code={code} onCode={setCode} voucher={voucher} applied={applied} onApply={apply} onRemove={remove} />
              </div>
              <div className="mt-4 space-y-1.5 border-t border-border pt-4 text-[13px] text-text-mut">
                {voucher.data && (
                  <>
                    <div className="flex justify-between"><span>Harga</span><span>{rupiah(voucher.data.subtotal)}</span></div>
                    <div className="flex justify-between"><span>Diskon voucher</span><span>-{rupiah(voucher.data.discount)}</span></div>
                  </>
                )}
                <div className="flex justify-between text-base font-bold text-text">
                  <span>Total</span>
                  <span>{rupiah(voucher.data ? voucher.data.total : plan.price)}</span>
                </div>
              </div>
              <div className="mt-4"><ErrorText>{pay.error?.message}</ErrorText></div>
              <button type="button" onClick={onPay} disabled={pay.isPending || voucher.isFetching} className="btn-primary w-full justify-center mt-4 disabled:opacity-50">
                {pay.isPending && <Loader2 className="w-4 h-4 animate-spin" />} {voucher.data?.total === 0 ? "Aktifkan plan" : "Bayar sekarang"}
              </button>
              {voucher.data?.total !== 0 && (
                <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-text-dim">
                  <ShieldCheck className="w-3.5 h-3.5" /> Pembayaran diproses Midtrans
                </p>
              )}
            </Card>
          );
        }}
      </QueryView>
    </Page>
  );
}

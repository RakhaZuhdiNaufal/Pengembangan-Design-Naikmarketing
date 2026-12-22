import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Loader2, ShieldCheck } from "lucide-react";
import { checkout } from "../../api/billing.js";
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

export default function CheckoutPage() {
  // Mode demo tanpa kunci Midtrans: popup dilewati.
  const skipSnap = API_MOCK && !CONFIG.midtransClientKey;
  const { planSlug } = useParams();
  const navigate = useNavigate();
  const plans = useQuery({ queryKey: ["plans"], queryFn: getPlans });

  const pay = useMutation({
    meta: { inlineError: true },
    mutationFn: async () => {
      if (!skipSnap) await loadSnap();
      return checkout(planSlug);
    },
    onSuccess: ({ order_number, snap_token }) => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      // Callback Snap hanya memindahkan halaman; status aslinya dibaca dari API.
      const finish = () => navigate(`/payment/finish?order_id=${encodeURIComponent(order_number)}`);
      if (skipSnap) finish();
      else window.snap.pay(snap_token, { onSuccess: finish, onPending: finish, onError: finish, onClose: finish });
    },
  });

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
              <div className="mt-5 flex justify-between border-t border-border pt-4 font-bold text-text">
                <span>Total</span>
                <span>{rupiah(plan.price)}</span>
              </div>
              <div className="mt-4"><ErrorText>{pay.error?.message}</ErrorText></div>
              <button type="button" onClick={() => pay.mutate()} disabled={pay.isPending} className="btn-primary w-full justify-center mt-4 disabled:opacity-50">
                {pay.isPending && <Loader2 className="w-4 h-4 animate-spin" />} Bayar sekarang
              </button>
              <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-text-dim">
                <ShieldCheck className="w-3.5 h-3.5" /> Pembayaran diproses Midtrans
              </p>
            </Card>
          );
        }}
      </QueryView>
    </Page>
  );
}

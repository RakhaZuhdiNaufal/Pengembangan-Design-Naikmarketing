import { useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { getOrder } from "../../api/billing.js";
import { API_MOCK, postData } from "../../api/client.js";
import { queryClient } from "../../api/queryClient.js";
import { Card, ErrorText, QueryView, StatusBadge } from "../../components/feedback.jsx";
import { refreshQuota } from "../../hooks/useQuota.js";
import { rupiah } from "../../lib/format.js";

const POLL_MS = 5000;
const MESSAGE = {
  pending: "Menunggu konfirmasi pembayaran. Halaman ini diperbarui otomatis.",
  paid: "Pembayaran diterima dan plan kamu sudah aktif.",
  failed: "Pembayaran gagal. Kamu bisa mencoba lagi.",
  expired: "Batas waktu pembayaran habis. Silakan buat order baru.",
  cancelled: "Order ini dibatalkan.",
  refunded: "Pembayaran sudah dikembalikan.",
};

export default function PaymentFinishPage() {
  const orderNumber = useSearchParams()[0].get("order_id");
  const query = useQuery({
    queryKey: ["orders", "detail", orderNumber],
    queryFn: () => getOrder(orderNumber),
    enabled: !!orderNumber,
    staleTime: 0,
    refetchInterval: (q) => (q.state.data && q.state.data.status !== "pending" ? false : POLL_MS),
  });
  const status = query.data?.status;

  useEffect(() => {
    if (status !== "paid") return;
    refreshQuota();
    queryClient.invalidateQueries({ queryKey: ["invoices"] });
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
  }, [status]);

  const simulate = useMutation({
    mutationFn: () => postData(`/__mock/orders/${encodeURIComponent(orderNumber)}/pay`),
    onSuccess: () => query.refetch(),
  });

  return (
    <main className="min-h-screen bg-bg text-text flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <h1 className="text-xl font-bold font-headline mb-4">Status pembayaran</h1>
        {!orderNumber ? (
          <ErrorText>Nomor order tidak ada di alamat ini.</ErrorText>
        ) : (
          <QueryView query={query}>
            {(order) => (
              <div className="space-y-4 text-[13px]" aria-live="polite">
                <StatusBadge status={order.status} />
                <p>{MESSAGE[order.status]}</p>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-text-mut">
                  <dt>Order</dt><dd className="text-text break-all">{order.order_number}</dd>
                  <dt>Plan</dt><dd className="text-text">{order.plan.name}</dd>
                  <dt>Total</dt><dd className="text-text">{rupiah(order.total)}</dd>
                </dl>
                {order.status === "pending" && API_MOCK && (
                  <button type="button" onClick={() => simulate.mutate()} disabled={simulate.isPending} className="btn-ghost !border-amber-500 disabled:opacity-50">
                    Simulasikan pembayaran (demo)
                  </button>
                )}
                {["pending", "failed", "expired", "cancelled"].includes(order.status) && (
                  <Link to={`/app/billing/checkout/${order.plan.slug}`} className="btn-ghost !inline-flex">Bayar lagi</Link>
                )}
              </div>
            )}
          </QueryView>
        )}
        <div className="mt-6 flex flex-wrap gap-2 border-t border-border pt-4">
          <Link to="/app" className="btn-primary">Ke studio</Link>
          <Link to="/app/billing" className="btn-ghost">Plan & tagihan</Link>
        </div>
      </Card>
    </main>
  );
}

import { useEffect, useRef } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { getOrder } from "../../api/billing.js";
import { API_MOCK, postData } from "../../api/client.js";
import { queryClient } from "../../api/queryClient.js";
import { Card, QueryView, StatusBadge } from "../../components/feedback.jsx";
import { refreshQuota } from "../../hooks/useQuota.js";
import { rupiah } from "../../lib/format.js";

const POLL_MS = 5000;
const MESSAGE = {
  pending: "Menunggu konfirmasi pembayaran. Status diperbarui otomatis.",
  paid: "Pembayaran diterima dan plan kamu sudah aktif.",
  failed: "Pembayaran gagal. Kamu bisa mencoba lagi.",
  expired: "Batas waktu pembayaran habis. Silakan buat order baru.",
  cancelled: "Order ini dibatalkan.",
  refunded: "Pembayaran sudah dikembalikan.",
};

const checkoutUrl = (order) =>
  `/app/billing/checkout/${order.plan.slug}${order.voucher_code ? `?voucher=${encodeURIComponent(order.voucher_code)}` : ""}`;

// Hasil pembayaran satu order, tampil di atas halaman Plan & tagihan.
export default function PaymentStatus({ orderNumber, onClose }) {
  const box = useRef(null);
  const query = useQuery({
    queryKey: ["orders", "detail", orderNumber],
    queryFn: () => getOrder(orderNumber),
    staleTime: 0,
    refetchInterval: (q) => (q.state.data && q.state.data.status !== "pending" ? false : POLL_MS),
  });
  const status = query.data?.status;

  useEffect(() => {
    box.current.scrollIntoView({ block: "nearest" });
  }, [orderNumber]);

  useEffect(() => {
    if (status !== "paid") return;
    refreshQuota();
    queryClient.invalidateQueries({ queryKey: ["orders"] });
    queryClient.invalidateQueries({ queryKey: ["invoices"] });
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
  }, [status]);

  const simulate = useMutation({
    mutationFn: () => postData(`/__mock/orders/${encodeURIComponent(orderNumber)}/pay`),
    onSuccess: () => query.refetch(),
  });

  return (
    <div ref={box} className="scroll-mt-5">
      <Card title="Status pembayaran">
        <QueryView query={query}>
          {(order) => (
            <div className="space-y-4 text-[13px]" aria-live="polite">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={order.status} />
                <p>{MESSAGE[order.status]}</p>
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-text-mut">
                <dt>Order</dt><dd className="text-text break-all">{order.order_number}</dd>
                <dt>Plan</dt><dd className="text-text">{order.plan.name}</dd>
                {order.discount > 0 && (
                  <><dt>Voucher</dt><dd className="text-text">{order.voucher_code}, hemat {rupiah(order.discount)}</dd></>
                )}
                <dt>Total</dt><dd className="text-text">{rupiah(order.total)}</dd>
              </dl>
              {order.status === "pending" && API_MOCK && (
                <button type="button" onClick={() => simulate.mutate()} disabled={simulate.isPending} className="btn-ghost !border-amber-500 disabled:opacity-50">
                  Simulasikan pembayaran (demo)
                </button>
              )}
            </div>
          )}
        </QueryView>
        <div className="mt-4 flex flex-wrap gap-2">
          {["pending", "failed", "expired", "cancelled"].includes(status) && (
            <Link to={checkoutUrl(query.data)} className="btn-primary">{status === "pending" ? "Lanjut bayar" : "Bayar lagi"}</Link>
          )}
          <button type="button" onClick={onClose} className="btn-ghost">Tutup</button>
        </div>
      </Card>
    </div>
  );
}

import { useQuery } from "@tanstack/react-query";
import { adminApi } from "@/api/admin";
import { errorMessage } from "@/api/client";
import { Card, CardHeader } from "@/components/ui/Card";
import { ErrorState, LoadingState } from "@/components/ui/States";
import { PendingCard, PendingNotice } from "./PendingFields";

const MODE = { sandbox: "Sandbox (uji coba)", production: "Produksi (uang asli)" };

function Row({ label, children }) {
  return (
    <div>
      <dt className="text-xs text-text-dim">{label}</dt>
      <dd className="mt-0.5 break-all text-sm text-text">{children}</dd>
    </div>
  );
}

export function PaymentSettingsPage() {
  const query = useQuery({ queryKey: ["public", "settings"], queryFn: adminApi.publicSettings });
  const s = query.data;
  return (
    <>
      <PendingNotice>
        Konfigurasi Midtrans saat ini dibaca dari file .env server, jadi hanya bisa dilihat. Untuk mengubahnya, edit .env lalu restart backend.
      </PendingNotice>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Midtrans yang sedang dipakai" description="Dibaca langsung dari server." />
          {query.isLoading ? (
            <LoadingState />
          ) : query.isError ? (
            <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
          ) : (
            <dl className="space-y-4 px-5 py-4">
              <Row label="Mode">{MODE[s.midtrans_mode] ?? s.midtrans_mode ?? "-"}</Row>
              <Row label="Client Key">
                {s.midtrans_client_key ? <span className="font-mono text-xs">{s.midtrans_client_key}</span> : "Belum diisi, checkout tidak bisa dipakai"}
              </Row>
              <Row label="URL notifikasi (pasang di dashboard Midtrans)">
                <span className="font-mono text-xs">{"https://<domain-api>/api/payments/midtrans/notification"}</span>
              </Row>
            </dl>
          )}
        </Card>
        <PendingCard
          title="Ubah konfigurasi"
          fields={[
            ["Merchant ID"],
            ["Server Key", "Rahasia: nanti hanya tampil tersamar"],
            ["Metode pembayaran yang diaktifkan"],
            ["Masa berlaku transaksi (menit)"],
            ["Persentase pajak"],
          ]}
        />
      </div>
    </>
  );
}

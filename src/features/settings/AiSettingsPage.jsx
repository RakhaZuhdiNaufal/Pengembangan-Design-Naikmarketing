import { PendingCard, PendingNotice } from "./PendingFields";

export function AiSettingsPage() {
  return (
    <>
      <PendingNotice>Key OpenAI atau Cloudflare saat ini diatur lewat file .env server. Backend belum punya endpoint untuk melihat atau mengubahnya.</PendingNotice>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <PendingCard
          title="Koneksi & model"
          fields={[
            ["API key", "Rahasia: nanti hanya tampil tersamar"],
            ["Model gambar default"],
            ["Model teks default"],
            ["Kualitas default"],
            ["Moderasi", "Saring prompt yang melanggar aturan.", "toggle"],
          ]}
        />
        <PendingCard
          title="Biaya & batas"
          fields={[
            ["Harga per 1 juta token input (USD)"],
            ["Harga per 1 juta token output (USD)"],
            ["Estimasi token per gambar", "Per kualitas dan ukuran"],
            ["Batas token harian"],
            ["Batas biaya harian (USD)"],
            ["Batas job paralel"],
          ]}
        />
      </div>
    </>
  );
}

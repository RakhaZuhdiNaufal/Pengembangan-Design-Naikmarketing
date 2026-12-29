import { PendingCard, PendingNotice } from "./PendingFields";

export function AiSettingsPage() {
  return (
    <>
      <PendingNotice>Backend belum punya endpoint pengaturan AI, dan fitur generate gambar di server juga belum tersedia.</PendingNotice>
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

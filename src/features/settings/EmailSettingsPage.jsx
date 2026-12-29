import { PendingCard, PendingNotice } from "./PendingFields";

export function EmailSettingsPage() {
  return (
    <>
      <PendingNotice>
        SMTP saat ini diatur lewat file .env server. Backend belum punya endpoint untuk melihat, mengubah, atau mengirim email tes.
      </PendingNotice>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <PendingCard
          title="Server SMTP"
          fields={[["Host"], ["Port"], ["Username"], ["Password", "Rahasia: nanti hanya tampil tersamar"]]}
        />
        <PendingCard title="Pengirim" fields={[["Nama pengirim"], ["Alamat pengirim"]]} />
      </div>
    </>
  );
}

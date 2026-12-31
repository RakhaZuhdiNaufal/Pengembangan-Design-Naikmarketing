import { useState } from "react";
import { showAlert, useAlertStore } from "../../stores/alertStore.js";
import { useUiStore } from "../../stores/uiStore.js";
import { Panel, Row, RowSwitch } from "../profile/parts.jsx";

const TYPES = [
  { id: "generation", label: "Hasil generate", desc: "Saat gambar atau teks selesai dibuat" },
  { id: "payment", label: "Pembayaran", desc: "Saat pembayaran diterima atau dikembalikan" },
  { id: "subscription", label: "Plan", desc: "Saat plan berakhir atau diganti" },
];

export default function NotificationSettings() {
  const { enabled, types, setEnabled, setType } = useAlertStore();
  const notify = useUiStore((s) => s.notify);
  const [asking, setAsking] = useState(false);
  // Izin bisa dicabut dari pengaturan browser setelah tombolnya dinyalakan.
  const on = enabled && window.Notification?.permission === "granted";

  const toggle = async () => {
    if (on) return setEnabled(false);
    if (!("Notification" in window)) return notify("Browser ini tidak mendukung notifikasi.", "error");
    setAsking(true);
    const permission = await Notification.requestPermission();
    setAsking(false);
    if (permission !== "granted") return notify("Izin notifikasi ditolak. Izinkan lewat ikon di sebelah alamat web.", "error");
    if (!showAlert({ id: "aktif", title: "Notifikasi menyala", body: "Kabar terbaru akan muncul di sini." }))
      return notify("Browser ini tidak mendukung notifikasi.", "error");
    setEnabled(true);
  };

  return (
    <Panel title="Pengaturan notifikasi">
      <Row label="Notifikasi browser" action={<RowSwitch label="Notifikasi browser" checked={on} onChange={toggle} disabled={asking} />}>
        Muncul di perangkat ini selama web terbuka
      </Row>
      {TYPES.map((t) => (
        <Row key={t.id} label={t.label} action={<RowSwitch label={t.label} checked={on && types[t.id]} onChange={(v) => setType(t.id, v)} disabled={!on} />}>
          {t.desc}
        </Row>
      ))}
    </Panel>
  );
}

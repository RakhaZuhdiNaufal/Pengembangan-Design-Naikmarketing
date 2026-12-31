import { create } from "zustand";
import { persist } from "zustand/middleware";

// Notifikasi browser. Disimpan per perangkat, karena izinnya juga milik browser.
export const useAlertStore = create(
  persist(
    (set) => ({
      enabled: false,
      types: { generation: true, payment: true, subscription: true },
      // Notifikasi terakhir yang sudah dilihat browser ini; null berarti belum ada patokan.
      lastId: null,
      setEnabled: (enabled) => set({ enabled, lastId: null }),
      setType: (type, on) => set((s) => ({ types: { ...s.types, [type]: on } })),
      setLastId: (lastId) => set({ lastId }),
    }),
    { name: "dnm_alerts_v1" },
  ),
);

// false kalau browser tidak bisa menampilkannya, misalnya Chrome di Android.
export function showAlert({ id, title, body }) {
  try {
    new Notification(title, { body, icon: "/landing/brand/logo.png", tag: `dnm-${id}` });
    return true;
  } catch {
    return false;
  }
}

// Notifikasi baru yang perlu dimunculkan. Yang pertama kali dimuat hanya jadi patokan.
export function freshAlerts(items, { enabled, types, lastId }) {
  if (!enabled || lastId === null) return [];
  return items.filter((n) => !n.read_at && n.id > lastId && types[n.type] !== false).slice(0, 3);
}

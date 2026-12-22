import { create } from "zustand";

let noticeTimer;

export const useUiStore = create((set) => ({
  // Alasan modal upgrade terbuka; null berarti tertutup.
  upgradeReason: null,
  openUpgrade: (upgradeReason) => set({ upgradeReason }),
  closeUpgrade: () => set({ upgradeReason: null }),

  notice: null, // { message, type: "error" | "success" }
  notify: (message, type = "success") => {
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => set({ notice: null }), 5000);
    set({ notice: { message, type } });
  },

  // Generation terakhir per layanan, supaya kartu status tetap ada saat kembali.
  activeGenerations: {},
  setActiveGeneration: (service, id) =>
    set((s) => ({ activeGenerations: { ...s.activeGenerations, [service]: id } })),
  resetActiveGenerations: () => set({ activeGenerations: {} }),
}));

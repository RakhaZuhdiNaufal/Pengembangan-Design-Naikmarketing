import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

// Backend memakai token akses tunggal (berlaku TOKEN_TTL_DAYS) tanpa refresh token,
// jadi token disimpan di sessionStorage: hilang saat tab ditutup, aman dari reload.
export const useAuthStore = create(
  persist(
    (set) => ({
      token: null,
      user: null,
      notice: "",
      setSession: (token, user) => set({ token, user, notice: "" }),
      setUser: (user) => set({ user }),
      clear: (notice = "") => set({ token: null, user: null, notice }),
      clearNotice: () => set({ notice: "" }),
    }),
    {
      name: "dnm_admin_session",
      storage: createJSONStorage(() => sessionStorage),
      partialize: (s) => ({ token: s.token, user: s.user }),
    },
  ),
);

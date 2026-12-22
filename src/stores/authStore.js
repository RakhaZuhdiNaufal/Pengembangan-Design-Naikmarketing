import { create } from "zustand";

// Token hanya hidup di memori. Penanda ini bukan rahasia: ia cuma memberi tahu
// apakah perlu mencoba /auth/refresh saat halaman dibuka.
const HINT = "dnm_has_session";

export const hasSessionHint = () => localStorage.getItem(HINT) === "1";

export const useAuthStore = create((set) => ({
  status: "loading", // loading | guest | user
  accessToken: null,
  setSession: (accessToken) => {
    localStorage.setItem(HINT, "1");
    set({ accessToken, status: "user" });
  },
  clearSession: () => {
    localStorage.removeItem(HINT);
    set({ accessToken: null, status: "guest" });
  },
  setGuest: () => set({ accessToken: null, status: "guest" }),
}));

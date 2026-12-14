import { create } from "zustand";

const KEY = "dnm_admin_theme";
// Default terang, sama dengan frontend-user
const initial = () => (localStorage.getItem(KEY) === "dark" ? "dark" : "light");

export const useThemeStore = create((set) => ({
  theme: initial(),
  toggle: () =>
    set((s) => {
      const theme = s.theme === "dark" ? "light" : "dark";
      localStorage.setItem(KEY, theme);
      const el = document.documentElement;
      el.classList.toggle("theme-dark", theme === "dark");
      el.classList.toggle("dark", theme === "dark");
      el.classList.toggle("theme-light", theme === "light");
      return { theme };
    }),
}));

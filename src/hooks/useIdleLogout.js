import { useEffect } from "react";
import { useAuthStore } from "@/stores/authStore";
import { authApi } from "@/api/auth";

const MINUTES = Number(import.meta.env.VITE_IDLE_TIMEOUT_MINUTES) || 30;
const EVENTS = ["mousemove", "mousedown", "keydown", "scroll", "touchstart"];

// Sesi admin berakhir otomatis setelah 30 menit tanpa aktivitas (Bagian 7.5)
export function useIdleLogout() {
  const token = useAuthStore((s) => s.token);

  useEffect(() => {
    if (!token) return;
    let timer;
    const expire = () => {
      authApi.logout().catch(() => {});
      useAuthStore.getState().clear(`Sesi berakhir karena tidak ada aktivitas selama ${MINUTES} menit.`);
    };
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(expire, MINUTES * 60 * 1000);
    };
    reset();
    EVENTS.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    return () => {
      clearTimeout(timer);
      EVENTS.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [token]);
}

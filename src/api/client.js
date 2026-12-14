import axios from "axios";
import { useAuthStore } from "@/stores/authStore";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  headers: { "Content-Type": "application/json", Accept: "application/json" },
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    // Token kedaluwarsa/dicabut: keluar dari sesi, router akan mengarahkan ke /login
    const isLogin = error.config?.url?.endsWith("/login");
    if (error.response?.status === 401 && !isLogin && useAuthStore.getState().token) {
      useAuthStore.getState().clear("Sesi sudah berakhir. Silakan login lagi.");
    }
    return Promise.reject(error);
  },
);

// Pesan error ramah dari backend ({ message, errors })
export function errorMessage(error) {
  if (!error) return "";
  if (error.response?.data?.message) return error.response.data.message;
  if (error.code === "ECONNABORTED") return "Server terlalu lama merespons. Coba lagi.";
  if (!error.response) return "Tidak bisa terhubung ke server. Pastikan backend sudah berjalan.";
  return "Terjadi kesalahan. Coba lagi.";
}

// Error per field dari backend: { field: message }
export function fieldErrors(error) {
  const list = error?.response?.data?.errors;
  if (!Array.isArray(list)) return {};
  return Object.fromEntries(list.filter((e) => e.field).map((e) => [e.field, e.message]));
}

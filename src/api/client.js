import axios from "axios";
import { useAuthStore } from "../stores/authStore.js";

export const API_MOCK = import.meta.env.VITE_API_MOCK === "true";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
  timeout: 30_000,
});

if (API_MOCK) {
  api.defaults.adapter = async (config) =>
    (await import("./mock/adapter.js")).default(config);
}

export class ApiError extends Error {
  constructor({ message, code, status, details }) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

async function toApiError(error) {
  if (error instanceof ApiError) return error;
  let body = error.response?.data;
  // Unduhan memakai responseType blob, jadi pesan errornya ikut terbungkus blob.
  if (body instanceof Blob) {
    try {
      body = JSON.parse(await body.text());
    } catch {
      body = null;
    }
  }
  return new ApiError({
    status: error.response?.status ?? 0,
    code: body?.error?.code ?? (error.response ? "UNKNOWN" : "NETWORK_ERROR"),
    details: body?.error?.details,
    message:
      body?.error?.message ??
      (error.response
        ? "Server sedang bermasalah. Coba lagi beberapa saat."
        : "Tidak bisa terhubung ke server. Periksa koneksi internetmu."),
  });
}

let refreshing = null;

// Refresh token dirotasi backend, jadi dua refresh bersamaan akan saling
// mencabut. Satu promise per tab, dan satu kunci antar-tab.
export function refreshSession() {
  const run = () =>
    api.post("/auth/refresh", null, { skipRefresh: true }).then((r) => {
      useAuthStore.getState().setSession(r.data.data.access_token);
    });
  refreshing ??= Promise.resolve(
    globalThis.navigator?.locks
      ? navigator.locks.request("dnm-refresh", run)
      : run(),
  ).finally(() => {
    refreshing = null;
  });
  return refreshing;
}

api.interceptors.request.use((config) => {
  const { accessToken } = useAuthStore.getState();
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

api.interceptors.response.use(undefined, async (error) => {
  const config = error.config;
  const canRefresh =
    error.response?.status === 401 && config && !config.skipRefresh && !config.retried;
  if (!canRefresh) throw await toApiError(error);

  try {
    await refreshSession();
  } catch (refreshError) {
    // Gangguan jaringan bukan alasan mengeluarkan pengguna.
    if ([401, 403].includes(refreshError.status)) useAuthStore.getState().clearSession();
    throw refreshError;
  }
  return api.request({ ...config, retried: true });
});

export const getData = (url, config) => api.get(url, config).then((r) => r.data.data);
export const getList = (url, params) =>
  api.get(url, { params }).then((r) => ({ items: r.data.data, meta: r.data.meta }));
export const postData = (url, body, config) =>
  api.post(url, body, config).then((r) => r.data.data);

// randomUUID hanya ada di konteks aman (https/localhost).
export function newIdempotencyKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function downloadFile(url, filename) {
  const { data } = await api.get(url, { responseType: "blob" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(data);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

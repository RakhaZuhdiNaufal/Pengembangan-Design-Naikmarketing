import { api, getData, postData, refreshSession } from "./client.js";
import { queryClient } from "./queryClient.js";
import { hasSessionHint, useAuthStore } from "../stores/authStore.js";
import { useUiStore } from "../stores/uiStore.js";

const PUBLIC = { skipRefresh: true };

// Data akun sebelumnya tidak boleh terlihat oleh akun berikutnya.
function forgetAccountData() {
  useUiStore.getState().resetActiveGenerations();
  queryClient.removeQueries();
}

export async function login({ email, password }) {
  const data = await postData("/auth/login", { email, password }, PUBLIC);
  forgetAccountData();
  useAuthStore.getState().setSession(data.access_token);
}

export async function logout({ everywhere = false } = {}) {
  await api.post(everywhere ? "/auth/logout-all" : "/auth/logout");
  useAuthStore.getState().clearSession();
  forgetAccountData();
}

export async function restoreSession() {
  const { setGuest, clearSession } = useAuthStore.getState();
  if (!hasSessionHint()) return setGuest();
  try {
    await refreshSession();
  } catch (error) {
    if ([401, 403].includes(error.status)) clearSession();
    else setGuest();
  }
}

export const register = (body) => postData("/auth/register", body, PUBLIC);
export const verifyEmail = (body) => postData("/auth/verify-email", body, PUBLIC);
export const resendVerification = (email) =>
  postData("/auth/resend-verification", { email }, PUBLIC);
export const forgotPassword = (email) => postData("/auth/forgot-password", { email }, PUBLIC);
export const resetPassword = (body) => postData("/auth/reset-password", body, PUBLIC);
export const getMe = () => getData("/auth/me");

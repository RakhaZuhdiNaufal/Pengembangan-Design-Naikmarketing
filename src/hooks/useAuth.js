import { useQuery } from "@tanstack/react-query";
import { getMe } from "../api/auth.js";
import { useAuthStore } from "../stores/authStore.js";

export function useAuth() {
  const status = useAuthStore((s) => s.status);
  const isAuthenticated = status === "user";
  const query = useQuery({ queryKey: ["me"], queryFn: getMe, enabled: isAuthenticated });
  return { status, isAuthenticated, user: query.data, query };
}

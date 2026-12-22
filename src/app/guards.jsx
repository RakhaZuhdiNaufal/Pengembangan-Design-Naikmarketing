import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuthStore } from "../stores/authStore.js";
import { FullPageLoading } from "../components/feedback.jsx";

export function RequireAuth() {
  const status = useAuthStore((s) => s.status);
  const location = useLocation();
  if (status === "loading") return <FullPageLoading />;
  if (status === "guest")
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}

export function GuestOnly() {
  const status = useAuthStore((s) => s.status);
  const location = useLocation();
  if (status === "loading") return <FullPageLoading />;
  if (status === "user") return <Navigate to={location.state?.from ?? "/app"} replace />;
  return <Outlet />;
}

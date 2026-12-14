import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuthStore } from "@/stores/authStore";
import { authApi } from "@/api/auth";
import { LoadingState } from "@/components/ui/States";

// Hanya role admin yang boleh masuk. Backend tetap mengecek lewat requireAdmin.
export function RequireAdmin({ children }) {
  const { token, user, setUser, clear } = useAuthStore();
  const location = useLocation();
  const [checked, setChecked] = useState(false);

  // Cek ulang profil sekali saat panel dibuka (token bisa saja sudah dicabut/role berubah)
  useEffect(() => {
    if (!token) return;
    let alive = true;
    authApi
      .profile()
      .then((u) => {
        if (!alive) return;
        if (u.role !== "admin") clear("Akun ini bukan admin.");
        else setUser(u);
      })
      .catch(() => {})
      .finally(() => alive && setChecked(true));
    return () => {
      alive = false;
    };
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!token || (user && user.role !== "admin")) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  if (!checked && !user) return <LoadingState label="Memeriksa sesi..." />;
  return children;
}

// Sudah login: kembali ke halaman yang tadi diminta (atau dashboard)
export function GuestOnly({ children }) {
  const token = useAuthStore((s) => s.token);
  const location = useLocation();
  return token ? <Navigate to={location.state?.from || "/dashboard"} replace /> : children;
}

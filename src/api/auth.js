import { api } from "./client";

export const authApi = {
  login: (email, password) => api.post("/login", { email, password }).then((r) => r.data),
  logout: () => api.post("/logout").then((r) => r.data),
  // Cabut token tertentu tanpa menyimpannya ke sesi (dipakai saat yang login bukan admin)
  revoke: (token) => api.post("/logout", null, { headers: { Authorization: `Bearer ${token}` } }).catch(() => {}),
  profile: () => api.get("/user-profile").then((r) => r.data.user),
  changePassword: (body) => api.post("/change-password", body).then((r) => r.data),
};

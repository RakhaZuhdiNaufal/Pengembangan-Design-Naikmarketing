// Endpoint admin backend (src/routes/admin.js di branch backend)
import { api } from "./client";

const data = (p) => p.then((r) => r.data);

// Buang parameter kosong supaya tidak ditolak validasi backend
const clean = (params) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v != null));

export const adminApi = {
  stats: () => data(api.get("/admin/stats")),

  users: (params) => data(api.get("/admin/users", { params: clean(params) })),
  updateUser: (id, body) => data(api.patch(`/admin/users/${id}`, body)),

  orders: (params) => data(api.get("/admin/orders", { params: clean(params) })),
  markOrderPaid: (code) => data(api.post(`/admin/orders/${code}/mark-paid`)),

  products: () => data(api.get("/admin/products")),
  createProduct: (body) => data(api.post("/admin/products", body)),
  updateProduct: (id, body) => data(api.patch(`/admin/products/${id}`, body)),

  vouchers: () => data(api.get("/admin/vouchers")),
  createVoucher: (body) => data(api.post("/admin/vouchers", body)),
  updateVoucher: (id, body) => data(api.patch(`/admin/vouchers/${id}`, body)),

  commissions: (params) => data(api.get("/admin/commissions", { params: clean(params) })),
  updateCommission: (id, status) => data(api.patch(`/admin/commissions/${id}`, { status })),

  settings: () => data(api.get("/admin/settings")),
  // Endpoint publik /api/v1 (dipakai frontend user), hasilnya dibungkus { success, data }
  publicSettings: () => data(api.get("/v1/public/settings")).then((r) => r.data),
  updateSettings: (body) => data(api.put("/admin/settings", body)),
};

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
  user: (id) => data(api.get(`/admin/users/${id}`)),
  setUserPlan: (id, slug) => data(api.post(`/admin/users/${id}/plan`, { plan_slug: slug })),
  adjustQuota: (id, body) => data(api.post(`/admin/users/${id}/quota`, body)),
  userUsage: (id, params) => data(api.get(`/admin/users/${id}/usage`, { params: clean(params) })),

  plans: () => data(api.get("/admin/plans")),
  createPlan: (body) => data(api.post("/admin/plans", body)),
  updatePlan: (id, body) => data(api.patch(`/admin/plans/${id}`, body)),

  planOrders: (params) => data(api.get("/admin/plan-orders", { params: clean(params) })),
  markPlanOrderPaid: (code) => data(api.post(`/admin/plan-orders/${code}/mark-paid`)),

  generations: (params) => data(api.get("/admin/generations", { params: clean(params) })),

  vouchers: () => data(api.get("/admin/vouchers")),
  createVoucher: (body) => data(api.post("/admin/vouchers", body)),
  updateVoucher: (id, body) => data(api.patch(`/admin/vouchers/${id}`, body)),

  commissions: (params) => data(api.get("/admin/commissions", { params: clean(params) })),
  updateCommission: (id, status) => data(api.patch(`/admin/commissions/${id}`, { status })),

  // Live chat. :id = ID user
  conversations: (params) => data(api.get("/admin/support/conversations", { params: clean(params) })),
  messages: (id, params = {}) => data(api.get(`/admin/support/conversations/${id}/messages`, { params: clean(params) })),
  sendMessage: (id, body) => data(api.post(`/admin/support/conversations/${id}/messages`, { body })),
  markRead: (id, lastId) => data(api.patch(`/admin/support/conversations/${id}/read`, { last_id: lastId })),

  settings: () => data(api.get("/admin/settings")),
  // Endpoint publik /api/v1 (dipakai frontend user), hasilnya dibungkus { success, data }
  publicSettings: () => data(api.get("/v1/public/settings")).then((r) => r.data),
  updateSettings: (body) => data(api.put("/admin/settings", body)),
};

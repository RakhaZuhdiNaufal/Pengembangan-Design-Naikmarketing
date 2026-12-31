import { api, getData, getList, postData } from "./client.js";

export const updateName = (name) => api.patch("/me", { name });
export const updatePassword = (body) => api.patch("/me/password", body);
export const getSessions = () => getData("/me/sessions");

export function uploadAvatar(file) {
  const form = new FormData();
  form.append("file", file);
  return api.post("/me/avatar", form);
}

export const getNotifications = (params) => getList("/notifications", params);
export const markRead = (id) => api.patch(`/notifications/${id}/read`);
export const markAllRead = () => api.patch("/notifications/read-all");

export const getSupportMessages = () => getData("/support/messages");
export const sendSupportMessage = (body) => postData("/support/messages", { body });

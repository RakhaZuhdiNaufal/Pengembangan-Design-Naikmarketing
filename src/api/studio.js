import { api, getData, getList, newIdempotencyKey, postData } from "./client.js";

export const getServices = () => getData("/services");

export const getHistories = (params) => getList("/prompt-histories", params);
export const saveHistory = (body) => postData("/prompt-histories", body);
export const importHistories = (entries) => postData("/prompt-histories/import", { entries });
export const deleteHistory = (id) => api.delete(`/prompt-histories/${id}`);
export const clearHistories = () => api.delete("/prompt-histories");

export function uploadPhoto(file) {
  const form = new FormData();
  form.append("file", file);
  return postData("/uploads", form).then((d) => d.upload_id);
}

export const createGeneration = (body, idempotencyKey) =>
  postData("/generations", body, { headers: { "Idempotency-Key": idempotencyKey } });
export const getGenerations = (params) => getList("/generations", params);
export const getGeneration = (id) => getData(`/generations/${id}`);
export const cancelGeneration = (id) => postData(`/generations/${id}/cancel`);
export const regenerate = (id) =>
  postData(`/generations/${id}/regenerate`, null, {
    headers: { "Idempotency-Key": newIdempotencyKey() },
  });
export const deleteGeneration = (id) => api.delete(`/generations/${id}`);

export const getUsageSummary = () => getData("/usage/summary");
export const getUsageHistory = (params) => getList("/usage/history", params);
export const getUsageEstimate = (params) => getData("/usage/estimate", { params });

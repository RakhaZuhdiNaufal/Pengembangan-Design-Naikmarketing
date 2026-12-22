import { getData } from "./client.js";

export const getSettings = () => getData("/public/settings", { skipRefresh: true, timeout: 2500 });
export const getPlans = () => getData("/public/plans", { skipRefresh: true });

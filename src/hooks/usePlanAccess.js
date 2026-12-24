import { useQuery } from "@tanstack/react-query";
import { getSubscription } from "../api/billing.js";
import { getServices } from "../api/studio.js";

const SIZE_BY_RATIO = {
  "1:1": "1024x1024",
  "4:5": "1024x1536",
  "9:16": "1024x1536",
  "16:9": "1536x1024",
};

export const sizeForRatio = (ratio) => SIZE_BY_RATIO[ratio];

// Opsi yang boleh dipilih = irisan izin plan dan kemampuan layanan.
export function generationOptions(plan, service) {
  const both = (key) => plan[key].filter((x) => !service[key] || service[key].includes(x));
  const sizes = both("allowed_sizes");
  return {
    qualities: both("allowed_qualities"),
    ratios: Object.keys(SIZE_BY_RATIO).filter((r) => sizes.includes(SIZE_BY_RATIO[r])),
    maxImages: Math.min(4, plan.max_images_per_request),
  };
}

// Logo punya dua kemampuan; mockup butuh foto, logo biasa tidak.
export function generationType(service, input) {
  if (service.slug === "logoaffiliate") return input.output_mode === "mockup" ? "image_edit" : "image";
  return service.capabilities[0] ?? null;
}

// Selama data belum termuat dianggap terbuka; penjaga aslinya backend.
export function serviceAccess(slug, plan, services) {
  if (services && !services.some((s) => s.slug === slug && s.is_active !== false)) return "inactive";
  if (plan && !plan.services.includes(slug)) return "locked";
  return "open";
}

export function usePlanAccess() {
  const subscriptionQuery = useQuery({ queryKey: ["subscription"], queryFn: getSubscription });
  const servicesQuery = useQuery({ queryKey: ["services"], queryFn: getServices });
  const subscription = subscriptionQuery.data;
  const services = servicesQuery.data;
  const plan = subscription?.plan;
  // Query yang datanya belum ada, supaya pemakainya bisa menampilkan memuat/gagal.
  const missing = [subscriptionQuery, servicesQuery].find((q) => !q.data);
  return { subscription, plan, services, missing, accessOf: (slug) => serviceAccess(slug, plan, services) };
}

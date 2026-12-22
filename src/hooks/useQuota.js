import { useQuery } from "@tanstack/react-query";
import { getUsageSummary } from "../api/studio.js";
import { queryClient } from "../api/queryClient.js";

const LOW_QUOTA = 0.2;

export function toQuota(summary) {
  const ratio = (left, total) => (total > 0 ? Math.min(1, left / total) : 0);
  const imageRatio = ratio(summary.images_left, summary.image_quota);
  const tokenRatio = ratio(summary.tokens_left, summary.token_quota);
  return {
    ...summary,
    imageRatio,
    tokenRatio,
    isLow: Math.min(imageRatio, tokenRatio) < LOW_QUOTA,
  };
}

export const useQuota = () =>
  useQuery({ queryKey: ["usage"], queryFn: getUsageSummary, select: toQuota });

// Setelah generate atau pembayaran: kuota, perkiraan, dan plan ikut berubah.
export function refreshQuota() {
  queryClient.invalidateQueries({ queryKey: ["usage"] });
  queryClient.invalidateQueries({ queryKey: ["subscription"] });
}

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getGeneration } from "../api/studio.js";
import { queryClient } from "../api/queryClient.js";
import { refreshQuota } from "./useQuota.js";

const POLL_MS = 3000;
const MAX_WAIT_MS = 3 * 60_000;
const FINAL = ["succeeded", "failed", "rejected", "cancelled"];

export const isFinal = (status) => FINAL.includes(status);

export function useGenerationStatus(id) {
  const [timedOutId, setTimedOutId] = useState(null);
  const timedOut = !!id && timedOutId === id;
  const query = useQuery({
    queryKey: ["generation", id],
    queryFn: () => getGeneration(id),
    enabled: !!id,
    refetchInterval: (q) => (timedOut || isFinal(q.state.data?.status) ? false : POLL_MS),
  });
  const status = query.data?.status;
  const running = !!id && !isFinal(status);

  useEffect(() => {
    if (!running || timedOut) return;
    const timer = setTimeout(() => setTimedOutId(id), MAX_WAIT_MS);
    return () => clearTimeout(timer);
  }, [id, running, timedOut]);

  // Kuota dan galeri baru berubah saat status berpindah ke final.
  const seenRunning = useRef(null);
  useEffect(() => {
    if (!status) return;
    if (!isFinal(status)) seenRunning.current = id;
    else if (seenRunning.current === id) {
      seenRunning.current = null;
      refreshQuota();
      queryClient.invalidateQueries({ queryKey: ["generations"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    }
  }, [id, status]);

  return {
    ...query,
    timedOut,
    keepWaiting: () => {
      setTimedOutId(null);
      query.refetch();
    },
  };
}

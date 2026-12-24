import { useMemo } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  clearHistories,
  deleteHistory,
  getHistories,
  importHistories,
  saveHistory,
} from "../api/studio.js";
import { queryClient } from "../api/queryClient.js";

const LEGACY_KEY = "dnm_history_v1";
const MAX_IMPORT = 200;

export const toEntry = (row) => ({
  id: row.id,
  ts: Date.parse(row.created_at),
  mode: row.service,
  label: row.title,
  prompt: row.prompt,
  snapshot: row.form_state,
  primaryColor: row.form_state?.primaryColor || row.form_state?.colorPrimary,
});

export const fromLegacy = (entry) => ({
  service: entry.mode,
  title: entry.label || "Tanpa judul",
  form_state: entry.snapshot ?? {},
  prompt: entry.prompt ?? "",
  created_at: new Date(entry.ts || Date.now()).toISOString(),
});

const refresh = () => queryClient.invalidateQueries({ queryKey: ["histories"] });

// Riwayat lama baru dihapus dari browser setelah server menerimanya.
export async function importLegacyHistory() {
  let entries;
  try {
    entries = JSON.parse(localStorage.getItem(LEGACY_KEY) || "[]");
  } catch {
    return;
  }
  if (!Array.isArray(entries)) return;
  const valid = entries.filter((e) => e?.mode).slice(0, MAX_IMPORT);
  if (!valid.length) return;
  try {
    await importHistories(valid.map(fromLegacy));
  } catch (error) {
    // 409 = akun ini sudah pernah impor; datanya dibiarkan supaya tidak hilang.
    if (error.code !== "CONFLICT") throw error;
    return;
  }
  localStorage.removeItem(LEGACY_KEY);
  refresh();
}

export function useHistory() {
  const query = useQuery({
    queryKey: ["histories", "recent"],
    queryFn: () => getHistories({ page: 1, limit: 30 }),
  });
  const { data } = query;
  const entries = useMemo(() => (data?.items ?? []).map(toEntry), [data]);
  const { mutate: add } = useMutation({
    mutationFn: ({ mode, label, prompt, snapshot }) =>
      saveHistory({ service: mode, title: label, form_state: snapshot, prompt }),
    onSuccess: refresh,
  });
  const { mutate: remove, isPending: removing } = useMutation({ mutationFn: deleteHistory, onSuccess: refresh });
  const { mutate: clear, isPending: clearing } = useMutation({ mutationFn: clearHistories, onSuccess: refresh });
  return { query, entries, total: data?.meta?.total, add, remove, clear, deleting: removing || clearing };
}

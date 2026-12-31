// Data live chat dari /admin/support. Backend belum realtime, jadi diambil ulang tiap 5 detik.
import { useQuery } from "@tanstack/react-query";
import { adminApi } from "@/api/admin";

export const POLL_MS = 5000;
export const SUPPORT_KEY = ["admin", "support"];
export const messagesKey = (userId) => [...SUPPORT_KEY, "messages", userId];

// Gabungkan pesan berdasarkan id, urut dari yang paling lama
export function mergeMessages(a, b) {
  const byId = new Map([...a, ...b].map((m) => [m.id, m]));
  return [...byId.values()].sort((x, y) => x.id - y.id);
}

// Ambil pesan terbaru tanpa membuang pesan lama yang sudah dimuat admin.
// Kalau ada jarak di antara keduanya, pesan lama dibuang supaya tidak ada yang terlewat.
export function withLatest(prev, res) {
  const latest = { user: res.user, messages: res.data, hasMore: res.meta.has_more };
  if (!prev?.messages.length || !res.data.length) return latest;
  if (res.meta.has_more && res.data[0].id > prev.messages.at(-1).id) return latest;
  return { user: res.user, messages: mergeMessages(prev.messages, res.data), hasMore: prev.hasMore };
}

// Jumlah percakapan yang belum dibaca, untuk badge di menu
export function useUnreadChats() {
  const { data } = useQuery({
    queryKey: [...SUPPORT_KEY, "unread"],
    queryFn: () => adminApi.conversations({ page: 1, per_page: 1 }),
    refetchInterval: POLL_MS * 3,
  });
  return data?.meta.unread ?? 0;
}

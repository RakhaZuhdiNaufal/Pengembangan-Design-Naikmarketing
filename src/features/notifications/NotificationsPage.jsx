import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Bell } from "lucide-react";
import { getNotifications, markAllRead, markRead } from "../../api/account.js";
import { queryClient } from "../../api/queryClient.js";
import { EmptyState, Page, Pager, QueryView } from "../../components/feedback.jsx";
import { dateTime } from "../../lib/format.js";
import { freshAlerts, showAlert, useAlertStore } from "../../stores/alertStore.js";

const refresh = () => queryClient.invalidateQueries({ queryKey: ["notifications"] });

export function NotificationBell() {
  const alerts = useAlertStore();
  const { data } = useQuery({
    queryKey: ["notifications", 1],
    queryFn: () => getNotifications({ page: 1, limit: 20 }),
    refetchInterval: 60_000,
    refetchIntervalInBackground: alerts.enabled, // paling berguna justru saat tab tidak dilihat
  });
  useEffect(() => {
    if (!data || !alerts.enabled) return;
    freshAlerts(data.items, alerts).forEach(showAlert);
    const newest = Math.max(alerts.lastId ?? 0, ...data.items.map((n) => n.id));
    if (newest !== alerts.lastId) alerts.setLastId(newest);
  }, [data, alerts]);
  // meta.unread belum ada di kontrak; tanpa itu dihitung dari halaman pertama.
  const unread = data?.meta.unread ?? data?.items.filter((n) => !n.read_at).length ?? 0;
  return (
    <Link to="/app/notifications" aria-label={`Notifikasi, ${unread} belum dibaca`} className="relative p-2 rounded text-text-mut hover:text-text hover:bg-bg-elev">
      <Bell className="w-5 h-5" />
      {unread > 0 && (
        <span className="absolute top-0 right-0 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-bold leading-4 text-center">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </Link>
  );
}

export default function NotificationsPage() {
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: ["notifications", page], queryFn: () => getNotifications({ page, limit: 20 }) });
  const read = useMutation({ mutationFn: markRead, onSuccess: refresh });
  const readAll = useMutation({ mutationFn: markAllRead, onSuccess: refresh });
  return (
    <Page
      title="Notifikasi"
      actions={<button type="button" onClick={() => readAll.mutate()} disabled={readAll.isPending} className="btn-ghost disabled:opacity-50">Tandai semua dibaca</button>}
    >
      <QueryView query={query} isEmpty={(d) => d.items.length === 0} empty={<EmptyState title="Belum ada notifikasi" />}>
        {({ items, meta }) => (
          <>
            <ul className="bg-bg-panel border border-border rounded-lg divide-y divide-border">
              {items.map((n) => (
                <li key={n.id} className="flex items-start gap-3 px-4 py-3">
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm text-text ${n.read_at ? "" : "font-bold"}`}>{n.title}</p>
                    <p className="text-[13px] text-text-mut">{n.body}</p>
                    <p className="text-[11px] text-text-dim mt-1">{dateTime(n.created_at)}</p>
                  </div>
                  {!n.read_at && (
                    <button type="button" onClick={() => read.mutate(n.id)} disabled={read.isPending} className="disabled:opacity-50 text-[12px] font-semibold text-accent">Tandai dibaca</button>
                  )}
                </li>
              ))}
            </ul>
            <Pager meta={meta} onPage={setPage} />
          </>
        )}
      </QueryView>
    </Page>
  );
}

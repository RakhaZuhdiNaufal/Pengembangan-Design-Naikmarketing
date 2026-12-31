import { useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, MessageCircle } from "lucide-react";
import clsx from "clsx";
import { adminApi } from "@/api/admin";
import { errorMessage } from "@/api/client";
import { useListParams } from "@/hooks/useListParams";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { SearchInput } from "@/components/ui/SearchInput";
import { FilterTabs } from "@/components/ui/FilterTabs";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/States";
import { dateTime, num } from "@/lib/format";
import { ChatPanel } from "./ChatPanel";
import { POLL_MS, SUPPORT_KEY } from "./chat";

const STATUS_OPTIONS = [["", "Semua"], ["unread", "Belum dibaca"]];

function ConversationItem({ item, active, to }) {
  const { user, unread, last_message: last } = item;
  return (
    <li>
      <Link
        to={to}
        aria-current={active ? "true" : undefined}
        className={clsx("block border-b border-border px-4 py-3 transition-colors", active ? "bg-accent-sm" : "hover:bg-bg-elev")}
      >
        <div className="flex items-center justify-between gap-2">
          <p className={clsx("truncate text-sm text-text", unread > 0 && "font-semibold")}>{user.name}</p>
          {unread > 0 && (
            <span aria-label={`${unread} pesan belum dibaca`} className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium tabular-nums text-white">
              {num(unread)}
            </span>
          )}
        </div>
        <p className={clsx("mt-0.5 truncate text-xs", unread > 0 ? "text-text" : "text-text-mut")}>
          {last.sender === "admin" && "Admin: "}
          {last.body}
        </p>
        <p className="mt-1 text-[11px] text-text-dim">{dateTime(last.created_at)}</p>
      </Link>
    </li>
  );
}

export function SupportPage() {
  const { id } = useParams();
  const userId = id ? Number(id) : null;
  const { search } = useLocation(); // filter daftar tetap terbawa saat pindah chat
  const list = useListParams();
  const [drafts, setDrafts] = useState({}); // balasan yang belum dikirim, per user

  const params = { page: list.page, per_page: list.perPage, q: list.q, status: list.status };
  const query = useQuery({
    queryKey: [...SUPPORT_KEY, "conversations", params],
    queryFn: () => adminApi.conversations(params),
    placeholderData: keepPreviousData,
    staleTime: 0,
    refetchInterval: POLL_MS,
  });
  const rows = query.data?.data ?? [];
  const total = query.data?.meta.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / list.perPage));

  return (
    <>
      <PageHeader title="Live Chat" description="Balas pertanyaan user. Pesan baru muncul otomatis tiap 5 detik." />
      <Card className="flex h-[calc(100vh-13rem)] min-h-[460px] overflow-hidden">
        <section aria-label="Daftar chat" className={clsx("w-full flex-col border-border lg:flex lg:w-80 lg:shrink-0 lg:border-r", userId ? "hidden" : "flex")}>
          <div className="space-y-3 border-b border-border p-4">
            <SearchInput value={list.search} onChange={list.setSearch} placeholder="Cari nama atau email..." />
            <FilterTabs value={list.status} onChange={list.setStatus} options={STATUS_OPTIONS} />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {query.isLoading ? (
              <LoadingState />
            ) : !query.data ? (
              <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
            ) : rows.length ? (
              <ul>
                {rows.map((c) => (
                  <ConversationItem key={c.user.id} item={c} active={c.user.id === userId} to={{ pathname: `/support/${c.user.id}`, search }} />
                ))}
              </ul>
            ) : (
              <EmptyState
                title={list.status ? "Semua chat sudah dibaca" : list.q ? "Tidak ada chat yang cocok" : "Belum ada chat"}
                description={list.status || list.q ? undefined : "Chat muncul di sini setelah user mengirim pesan."}
              />
            )}
          </div>
          {pages > 1 && (
            <div className="flex items-center justify-between border-t border-border px-4 py-2 text-xs text-text-dim">
              <Button size="sm" variant="ghost" className="px-2" icon={ChevronLeft} aria-label="Halaman sebelumnya" disabled={list.page <= 1} onClick={() => list.setPage(list.page - 1)} />
              <span className="tabular-nums">
                {list.page} / {pages}
              </span>
              <Button size="sm" variant="ghost" className="px-2" icon={ChevronRight} aria-label="Halaman berikutnya" disabled={list.page >= pages} onClick={() => list.setPage(list.page + 1)} />
            </div>
          )}
        </section>

        <section aria-label="Percakapan" className={clsx("min-w-0 flex-1 flex-col lg:flex", userId ? "flex" : "hidden")}>
          {userId ? (
            <ChatPanel
              key={userId}
              userId={userId}
              draft={drafts[userId] ?? ""}
              onDraft={(uid, text) => setDrafts((d) => ({ ...d, [uid]: text }))}
              backTo={{ pathname: "/support", search }}
            />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <MessageCircle className="mb-3 h-8 w-8 text-text-dim" />
              <p className="text-sm font-medium text-text">Pilih chat untuk mulai membalas</p>
            </div>
          )}
        </section>
      </Card>
    </>
  );
}

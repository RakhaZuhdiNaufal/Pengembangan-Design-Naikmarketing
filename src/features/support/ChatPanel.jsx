import { useEffect, useLayoutEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Send } from "lucide-react";
import clsx from "clsx";
import { adminApi } from "@/api/admin";
import { errorMessage } from "@/api/client";
import { toast } from "@/stores/toastStore";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/States";
import { dateTime } from "@/lib/format";
import { mergeMessages, messagesKey, POLL_MS, SUPPORT_KEY, withLatest } from "./chat";

const MAX_LENGTH = 1000;
const NEAR_BOTTOM = 80; // px

function Messages({ messages, hasMore, onLoadOlder, loadingOlder }) {
  const box = useRef(null);
  const view = useRef({ atBottom: true, height: 0, oldest: null });
  const oldest = messages[0]?.id;
  const last = messages.at(-1);

  // Ikut turun ke pesan baru hanya kalau admin sedang di bawah atau baru membalas.
  // Saat pesan lama dimuat, posisi baca dipertahankan.
  useLayoutEffect(() => {
    const el = box.current;
    const v = view.current;
    const olderLoaded = v.oldest !== null && oldest < v.oldest;
    if (olderLoaded) el.scrollTop += el.scrollHeight - v.height;
    else if (v.atBottom || last?.sender === "admin") el.scrollTop = el.scrollHeight;
    v.height = el.scrollHeight;
    v.oldest = oldest ?? null;
  }, [oldest, last?.id, last?.sender]);

  const onScroll = () => {
    const el = box.current;
    view.current.atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM;
  };

  return (
    <div ref={box} onScroll={onScroll} role="log" aria-label="Isi chat" tabIndex={0} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
      {hasMore && (
        <div className="text-center">
          <Button size="sm" variant="secondary" loading={loadingOlder} onClick={onLoadOlder}>
            Muat pesan lama
          </Button>
        </div>
      )}
      {messages.length === 0 && <EmptyState title="Belum ada pesan" description="Tulis pesan di bawah untuk memulai chat dengan user ini." />}
      {messages.map((m) => {
        const mine = m.sender === "admin";
        return (
          <div key={m.id} className={clsx("flex flex-col", mine ? "items-end" : "items-start")}>
            <p className={clsx("max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-sm", mine ? "bg-accent text-white" : "bg-bg-elev text-text")}>
              <span className="sr-only">{mine ? "Admin: " : "User: "}</span>
              {m.body}
            </p>
            <span className="mt-1 text-[11px] text-text-dim">
              {mine && `${m.admin?.name ?? "Admin"} · `}
              {dateTime(m.created_at)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function Composer({ userId, text, onChange }) {
  const qc = useQueryClient();
  const body = text.trim();
  const send = useMutation({
    mutationFn: (value) => adminApi.sendMessage(userId, value),
    // Teks baru dikosongkan setelah terkirim, supaya tidak hilang kalau gagal
    onSuccess: (message) => {
      onChange(userId, "");
      qc.setQueryData(messagesKey(userId), (d) => d && { ...d, messages: mergeMessages(d.messages, [message]) });
      qc.invalidateQueries({ queryKey: [...SUPPORT_KEY, "conversations"] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const submit = (e) => {
    e.preventDefault();
    if (body && !send.isPending) send.mutate(body);
  };

  return (
    <form onSubmit={submit} className="border-t border-border p-3">
      <div className="flex items-end gap-2">
        <textarea
          rows={2}
          maxLength={MAX_LENGTH}
          value={text}
          readOnly={send.isPending}
          onChange={(e) => onChange(userId, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
          }}
          aria-label="Tulis balasan"
          placeholder="Tulis balasan..."
          className="w-full flex-1 resize-none rounded-lg border border-border bg-bg-panel px-3 py-2 text-sm text-text placeholder:text-text-dim focus:border-accent focus:outline-none focus:ring-[3px] focus:ring-accent-sm"
        />
        <Button type="submit" icon={Send} loading={send.isPending} disabled={!body} aria-label="Kirim balasan" title="Kirim balasan" className="px-3" />
      </div>
      <p className="mt-1.5 flex justify-between text-[11px] text-text-dim">
        <span>Enter untuk kirim, Shift+Enter untuk baris baru</span>
        <span className="tabular-nums">
          {text.length}/{MAX_LENGTH}
        </span>
      </p>
    </form>
  );
}

export function ChatPanel({ userId, draft, onDraft, backTo }) {
  const qc = useQueryClient();
  const key = messagesKey(userId);
  const query = useQuery({
    queryKey: key,
    queryFn: async () => {
      const res = await adminApi.messages(userId);
      return withLatest(qc.getQueryData(key), res);
    },
    staleTime: 0,
    refetchInterval: ({ state }) => (state.error?.response?.status === 404 ? false : POLL_MS),
  });

  const older = useMutation({
    mutationFn: (before) => adminApi.messages(userId, { before }),
    onSuccess: (res) => qc.setQueryData(key, (d) => d && { ...d, messages: mergeMessages(res.data, d.messages), hasMore: res.meta.has_more }),
    onError: (err) => toast.error(errorMessage(err)),
  });

  // Tandai dibaca sampai pesan terakhir yang benar-benar tampil
  const messages = query.data?.messages;
  const lastId = messages?.at(-1)?.id;
  const hasUnread = messages?.some((m) => m.sender === "user" && !m.read_at) ?? false;
  const marked = useRef(0);
  useEffect(() => {
    if (!hasUnread || lastId <= marked.current) return;
    marked.current = lastId;
    adminApi
      .markRead(userId, lastId)
      .then(() => qc.invalidateQueries({ queryKey: SUPPORT_KEY }))
      .catch(() => {
        marked.current = 0; // dicoba lagi saat pesan diambil ulang
      });
  }, [hasUnread, lastId, userId, qc, query.dataUpdatedAt]);

  if (!query.data) {
    return query.isError ? <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} /> : <LoadingState label="Memuat chat..." />;
  }

  const { user, hasMore } = query.data;
  return (
    <>
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <Link to={backTo} aria-label="Kembali ke daftar chat" className="-ml-2 rounded-lg p-2 text-text-mut hover:bg-bg-elev lg:hidden">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-text">{user.name}</p>
          <p className="truncate text-xs text-text-dim">{user.email}</p>
        </div>
        <Link to={`/users/${user.id}`} className="whitespace-nowrap text-xs font-medium text-accent hover:underline">
          Lihat user
        </Link>
      </div>
      {query.isError && <p className="border-b border-border px-4 py-2 text-xs text-bad">Gagal mengambil pesan baru: {errorMessage(query.error)}</p>}
      <Messages messages={messages} hasMore={hasMore} loadingOlder={older.isPending} onLoadOlder={() => older.mutate(messages[0].id)} />
      <Composer userId={userId} text={draft} onChange={onDraft} />
    </>
  );
}

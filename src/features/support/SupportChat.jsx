import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { getSupportMessages, sendSupportMessage } from "../../api/account.js";
import { queryClient } from "../../api/queryClient.js";
import { ErrorText, QueryView } from "../../components/feedback.jsx";
import { dateTime } from "../../lib/format.js";
import { Panel } from "../profile/parts.jsx";

const MAX_LENGTH = 1000;

function Messages({ items }) {
  const box = useRef(null);
  const newest = items.at(-1)?.id;
  useEffect(() => {
    box.current.scrollTop = box.current.scrollHeight;
  }, [newest]);
  return (
    <div ref={box} role="log" aria-label="Isi chat" tabIndex={0} className="h-[380px] max-h-[50vh] overflow-y-auto px-5 py-4 space-y-3">
      {items.length === 0 && <p className="h-full flex items-center justify-center text-center text-sm text-text-mut">Belum ada pesan. Tulis kendalamu di bawah.</p>}
      {items.map((m) => {
        const mine = m.sender === "user";
        return (
          <div key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
            <p className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap break-words ${mine ? "bg-accent text-accent-on" : "bg-bg-elev text-text"}`}>
              <span className="sr-only">{mine ? "Kamu: " : "Admin: "}</span>
              {m.body}
            </p>
            <span className="mt-1 text-[11px] text-text-mut">{mine ? "" : "Admin · "}{dateTime(m.created_at)}</span>
          </div>
        );
      })}
    </div>
  );
}

function Composer() {
  const [text, setText] = useState("");
  const body = text.trim();
  const send = useMutation({
    meta: { inlineError: true },
    mutationFn: sendSupportMessage,
    // Teks baru dikosongkan setelah terkirim, supaya tidak hilang kalau gagal.
    onSuccess: () => {
      setText("");
      return queryClient.invalidateQueries({ queryKey: ["support"] });
    },
  });
  const submit = (e) => {
    e.preventDefault();
    if (body && !send.isPending) send.mutate(body);
  };
  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
  };
  return (
    <form onSubmit={submit} className="px-5 py-4 space-y-3">
      <ErrorText>{send.error?.message}</ErrorText>
      <div className="flex items-end gap-2">
        <textarea rows={2} maxLength={MAX_LENGTH} value={text} readOnly={send.isPending} onChange={(e) => setText(e.target.value)} onKeyDown={onKeyDown} aria-label="Tulis pesan" placeholder="Tulis pesan" className="input flex-1 resize-none" />
        <button type="submit" disabled={!body || send.isPending} aria-label="Kirim pesan" className="btn-primary h-11 w-11 !p-0 shrink-0 inline-flex items-center justify-center disabled:opacity-50">
          <Send className="w-4 h-4" />
        </button>
      </div>
    </form>
  );
}

export default function SupportChat() {
  const query = useQuery({
    queryKey: ["support"],
    queryFn: getSupportMessages,
    staleTime: 0,
    // shortcut: pesan dicek tiap 5 detik, ganti ke WebSocket kalau pengguna chat sudah ramai.
    refetchInterval: ({ state }) => (state.error?.status === 404 ? false : 5000),
  });
  return (
    <Panel title="Live chat dengan admin">
      {query.error?.status === 404 ? (
        <p className="px-5 py-10 text-center text-sm text-text-mut">Live chat belum aktif. Sementara ini hubungi kami lewat kontak di bawah.</p>
      ) : query.data ? (
        <>
          <Messages items={query.data} />
          <Composer />
        </>
      ) : (
        <div className="px-5 py-4"><QueryView query={query}>{() => null}</QueryView></div>
      )}
    </Panel>
  );
}

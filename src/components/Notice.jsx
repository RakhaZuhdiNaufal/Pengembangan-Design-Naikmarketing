import { useUiStore } from "../stores/uiStore.js";

export default function Notice() {
  const notice = useUiStore((s) => s.notice);
  return (
    <div aria-live="polite" className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[120] w-max max-w-[90vw]">
      {notice && (
        <div className={`rounded-lg px-4 py-3 text-[13px] font-medium text-white shadow-lg ${notice.type === "error" ? "bg-red-700" : "bg-emerald-700"}`}>
          {notice.message}
        </div>
      )}
    </div>
  );
}

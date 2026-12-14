const rupiahFmt = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const numberFmt = new Intl.NumberFormat("id-ID");
const dateFmt = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export const rupiah = (v) => (v == null ? "-" : rupiahFmt.format(v));
export const num = (v) => (v == null ? "-" : numberFmt.format(v));
export const date = (v) => (v ? dateFmt.format(new Date(v)) : "-");
export const dateTime = (v) => (v ? dateTimeFmt.format(new Date(v)) : "-");

// Nilai untuk <input type="datetime-local"> dari tanggal ISO (waktu lokal)
export function toLocalInput(v) {
  if (!v) return "";
  const d = new Date(v);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const rupiah = (n) => `Rp ${Number(n || 0).toLocaleString("id-ID")}`;
export const number = (n) => Number(n || 0).toLocaleString("id-ID");
export const date = (value) =>
  value
    ? new Date(value).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })
    : "-";
export const dateTime = (value) =>
  new Date(value).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
export const PERIOD_LABEL = { monthly: "bulan", yearly: "tahun", lifetime: "sekali bayar" };

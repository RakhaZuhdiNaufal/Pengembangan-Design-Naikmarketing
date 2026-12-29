// Kode referral dari link affiliate (/?ref=KODE). Disimpan 30 hari supaya tetap
// terpakai walau pengunjung melihat-lihat dulu sebelum daftar. Link terakhir yang dipakai.
const KEY = "dnm_ref";
const TTL = 30 * 24 * 60 * 60 * 1000;

export function captureReferral(search = window.location.search) {
  const code = new URLSearchParams(search).get("ref")?.trim().toUpperCase();
  if (!code || !/^[A-Z0-9_-]{1,30}$/.test(code)) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ code, until: Date.now() + TTL }));
  } catch { /* penyimpanan diblokir: kode masih bisa diketik sendiri */ }
}

export function savedReferral() {
  try {
    const { code, until } = JSON.parse(localStorage.getItem(KEY));
    return until > Date.now() ? code : "";
  } catch {
    return "";
  }
}

export function clearReferral() {
  try {
    localStorage.removeItem(KEY);
  } catch { /* tidak ada yang perlu dihapus */ }
}

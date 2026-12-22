import { useEffect, useState } from "react";
import { Loader2, ShieldCheck, AlertCircle, ArrowLeft, Check } from "lucide-react";

// Basis API sama persis dengan yang dipakai login dan ganti password,
// supaya satu VITE_API_URL mengatur semuanya.
function apiBase() {
  const raw = import.meta.env?.VITE_API_URL;
  if (!raw) return null;
  return raw.endsWith("/api") ? raw : `${raw}/api`;
}

function rupiah(n) {
  return "Rp " + Number(n || 0).toLocaleString("id-ID");
}

// Snap butuh script-nya sendiri, dan client key hanya diketahui setelah
// /config dibaca — jadi script disuntik saat runtime, bukan di index.html.
function muatSnap(src, clientKey) {
  return new Promise((resolve, reject) => {
    if (window.snap) return resolve();
    const ada = document.querySelector(`script[src="${src}"]`);
    if (ada) {
      ada.addEventListener("load", () => resolve());
      ada.addEventListener("error", () => reject(new Error("Script Midtrans gagal dimuat.")));
      return;
    }
    const s = document.createElement("script");
    s.src = src;
    s.setAttribute("data-client-key", clientKey);
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Script Midtrans gagal dimuat."));
    document.head.appendChild(s);
  });
}

export default function CheckoutPage() {
  const paket =
    new URLSearchParams(window.location.search).get("paket") || "regular";

  const [muat, setMuat] = useState(true);
  const [galat, setGalat] = useState(null);
  const [order, setOrder] = useState(null);
  const [snapSiap, setSnapSiap] = useState(false);
  // null | "aktif" (akun sudah aktif) | "bayar" (baru selesai membayar)
  const [selesai, setSelesai] = useState(null);

  useEffect(() => {
    let batal = false;

    (async () => {
      try {
        const base = apiBase();
        if (!base) throw new Error("VITE_API_URL belum diisi.");

        const token = localStorage.getItem("access_token");
        if (!token) throw new Error("Sesi kamu habis. Masuk ulang dulu.");

        const head = {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        };

        const [rCfg, rOrder] = await Promise.all([
          fetch(`${base}/config`, { headers: { Accept: "application/json" } }),
          fetch(`${base}/checkout`, {
            method: "POST",
            headers: head,
            body: JSON.stringify({ product_code: paket }),
          }),
        ]);

        const cfg = await rCfg.json().catch(() => ({}));
        const data = await rOrder.json().catch(() => ({}));

        if (!rOrder.ok) {
          // 409 = akun sudah aktif. Bukan kegagalan, tapi juga bukan
          // pembayaran — pesannya harus beda supaya tidak menyesatkan.
          if (data?.code === "ALREADY_ACTIVE") {
            if (!batal) { setSelesai("aktif"); setMuat(false); }
            return;
          }
          throw new Error(data?.message || "Gagal menyiapkan pembayaran.");
        }

        const clientKey = data.client_key || cfg?.midtrans?.clientKey;
        const snapJs = cfg?.midtrans?.snapJsUrl;
        if (!clientKey || !snapJs) {
          throw new Error(
            "Kunci Midtrans belum dipasang di server, jadi pembayaran belum bisa dibuka.",
          );
        }

        await muatSnap(snapJs, clientKey);
        if (batal) return;
        setOrder(data);
        setSnapSiap(true);
        setMuat(false);
      } catch (e) {
        if (!batal) { setGalat(e.message); setMuat(false); }
      }
    })();

    return () => { batal = true; };
  }, [paket]);

  function bayar() {
    if (!window.snap || !order?.snap_token) return;
    window.snap.pay(order.snap_token, {
      onSuccess: () => setSelesai("bayar"),
      onPending: () => setSelesai("bayar"),
      onError: () => setGalat("Pembayaran gagal diproses. Coba lagi."),
      onClose: () => {}, // order pending dipakai ulang, jadi tidak perlu apa-apa
    });
  }

  return (
    <div className="min-h-screen bg-bg text-text flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <a
          href="/app"
          className="inline-flex items-center gap-1.5 text-sm text-text-dim hover:text-text mb-5"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali
        </a>

        <div className="bg-bg-panel border border-border rounded-xl p-6 shadow-sm">
          {muat && (
            <div className="flex items-center gap-3 text-text-dim py-6">
              <Loader2 className="w-5 h-5 animate-spin shrink-0" />
              Menyiapkan pembayaran…
            </div>
          )}

          {!muat && selesai && (
            <div className="text-center py-4">
              <span className="w-12 h-12 rounded-full bg-accent-sm flex items-center justify-center mx-auto mb-4">
                <Check className="w-6 h-6 text-accent" />
              </span>
              <h1 className="font-headline text-xl font-bold mb-2">
                {selesai === "aktif"
                  ? "Akun kamu sudah aktif"
                  : "Pembayaran diterima"}
              </h1>
              <p className="text-sm text-text-dim leading-relaxed mb-5">
                {selesai === "aktif"
                  ? "Tidak ada yang perlu dibayar. Semua mode sudah terbuka."
                  : "Kalau statusnya masih menunggu, akses terbuka otomatis begitu Midtrans mengonfirmasi. Tidak perlu bayar ulang."}
              </p>
              <a
                href="/app"
                className="inline-flex items-center justify-center px-5 py-2.5 rounded bg-accent text-accent-on text-sm font-semibold hover:opacity-90"
              >
                Masuk studio
              </a>
            </div>
          )}

          {!muat && galat && !selesai && (
            <div>
              <div className="flex items-start gap-2.5 mb-4">
                <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                <div>
                  <h1 className="font-headline text-lg font-bold mb-1">
                    Belum bisa dibayar
                  </h1>
                  <p className="text-sm text-text-dim leading-relaxed">{galat}</p>
                </div>
              </div>
              <a
                href="/app"
                className="inline-flex items-center justify-center px-5 py-2.5 rounded border border-border text-sm font-semibold hover:border-accent"
              >
                Kembali ke studio
              </a>
            </div>
          )}

          {!muat && snapSiap && !galat && !selesai && (
            <div>
              <h1 className="font-headline text-xl font-bold mb-1">
                {order?.product?.name || "Konfirmasi pembayaran"}
              </h1>
              <p className="text-sm text-text-dim mb-5">
                Kode order {order?.order_code}
              </p>

              <div className="border-t border-border pt-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-text-dim">Subtotal</span>
                  <span>{rupiah(order?.subtotal)}</span>
                </div>
                {order?.discount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-text-dim">Diskon</span>
                    <span className="text-accent">
                      −{rupiah(order?.discount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-base pt-2 border-t border-border">
                  <span>Total</span>
                  <span>{rupiah(order?.total)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={bayar}
                className="w-full mt-6 px-5 py-3 rounded bg-accent text-accent-on text-sm font-semibold hover:opacity-90 shadow-sm"
              >
                Bayar sekarang
              </button>

              <p className="flex items-center justify-center gap-1.5 text-[11px] text-text-dim mt-4">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                Pembayaran diproses Midtrans
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

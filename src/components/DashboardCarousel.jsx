import { useState, useEffect, useRef } from "react";
import { CONFIG } from "../config.js";
import {
  ChevronLeft,
  ChevronRight,
  BadgePercent,
  Image,
  Youtube,
  Sparkles,
  ScanFace,
  UtensilsCrossed,
  ArrowRight,
} from "lucide-react";

// Tiap slide menunjuk ke satu mode nyata, bukan hiasan: tombolnya benar-benar
// membuka mode itu. Carousel yang isinya cuma gambar hanya menunda pengguna.
const SLIDES = [
  {
    // Satu-satunya slide yang menuju keluar app: halaman bayar yang sama
    // dengan tombol Early Access di landing. Teksnya ikut CONFIG supaya
    // tidak melenceng dari harga di landing kalau promonya diganti.
    href: CONFIG.paymentUrl,
    icon: BadgePercent,
    img: "/carousel-promo.jpg",
    baked: true,
    eyebrow: "Promo Early Access",
    title: `Akses penuh Rp ${CONFIG.price} per tahun`,
    desc: `Harga normal Rp ${CONFIG.priceStrike} — semua 12 mode kreatif dan 4 Affiliate Tools, tanpa kuota harian.`,
    cta: "Klaim Early Access",
  },
  {
    mode: "banner",
    icon: Image,
    img: "/carousel-serum.jpg",
    eyebrow: "Paling sering dipakai",
    title: "Feed profesional dalam hitungan detik",
    desc: "Isi detail produk, sistem susun komposisi, tipografi, dan warna jadi satu desain siap pakai.",
    cta: "Buat Design Feeds",
  },
  {
    mode: "thumbnail",
    icon: Youtube,
    img: "/carousel-youtube.jpg",
    baked: true,
    eyebrow: "Buat yang bikin video",
    title: "Thumbnail yang mengundang klik",
    desc: "Wajah, sorotan, dan komposisi disusun supaya video kamu menonjol di antrean.",
    cta: "Buat Thumbnail Youtube",
  },
  {
    mode: "logoaffiliate",
    icon: Sparkles,
    img: "/carousel-brand.jpg",
    baked: true,
    eyebrow: "Identitas brand",
    title: "Logo dan brand kit sekaligus",
    desc: "Logo utama plus mockup kartu nama, box, dan paper bag — semuanya satu gaya.",
    cta: "Buat Logo & Brand",
  },
  {
    mode: "facecard",
    icon: ScanFace,
    img: "/carousel-facecard.jpg",
    baked: true,
    eyebrow: "Konten editorial",
    title: "Analisa wajah bergaya majalah",
    desc: "Face feature, spectacles, style, color, sampai makeup — lima sudut analisa dalam satu mode.",
    cta: "Buat Face Card",
  },
  {
    mode: "menufb",
    icon: UtensilsCrossed,
    img: "/carousel-menufb.jpg",
    // Posternya sudah memuat judul, fitur dan harga sendiri. Menimpanya
    // dengan teks app berarti dua tulisan bertumpuk di tempat yang sama.
    baked: true,
    eyebrow: "Khusus kuliner",
    title: "Menu poster yang bikin lapar",
    desc: "Patisserie, restoran, healthy food, dessert — wireframe ikut berubah mengikuti isian.",
    cta: "Buat Menu F&B",
  },
];

const JEDA = 6000;

export default function DashboardCarousel({ onPick }) {
  const [aktif, setAktif] = useState(0);
  const [berhenti, setBerhenti] = useState(false);
  const wadahRef = useRef(null);

  // Pengguna yang mematikan animasi sistem tidak ikut diputar otomatis.
  const hematGerak =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    if (berhenti || hematGerak) return;
    const id = setInterval(
      () => setAktif((i) => (i + 1) % SLIDES.length),
      JEDA,
    );
    return () => clearInterval(id);
  }, [berhenti, hematGerak]);

  const ke = (i) => setAktif((i + SLIDES.length) % SLIDES.length);

  return (
    <div
      ref={wadahRef}
      className="relative mb-8 rounded-xl overflow-hidden border border-border bg-bg-panel group"
      role="region"
      aria-roledescription="carousel"
      aria-label="Sorotan mode studio"
      onMouseEnter={() => setBerhenti(true)}
      onMouseLeave={() => setBerhenti(false)}
      onFocusCapture={() => setBerhenti(true)}
      onBlurCapture={() => setBerhenti(false)}
    >
      {/* Rel slide. Semua slide tetap ada di DOM supaya tingginya stabil dan
          tidak ada lompatan tata letak saat berpindah. */}
      <div
        className={`flex ${hematGerak ? "" : "transition-transform duration-500 ease-out"}`}
        style={{ transform: `translateX(-${aktif * 100}%)` }}
      >
        {SLIDES.map((s, i) => {
          const Icon = s.icon;
          const genap = i % 2 === 0;
          // Slide ber-href menuju luar app, jadi harus tag <a> sungguhan:
          // biar bisa dibuka di tab baru dan terbaca sebagai tautan.
          const Klik = s.href ? "a" : "button";
          const propKlik = s.href
            ? { href: s.href, target: "_blank", rel: "noreferrer" }
            : { type: "button", onClick: () => onPick(s.mode) };
          return (
            <div
              key={s.mode || s.href}
              className="w-full shrink-0 min-w-0 flex"
              aria-hidden={i !== aktif}
            >
              <div
                /* w-full + induk flex: slide pendek ikut setinggi baris, supaya
                   latar kartu tidak menyembul sebagai pita putih di bawahnya. */
                className="relative w-full px-6 py-8 sm:px-10 sm:py-10 min-h-[220px] flex flex-col justify-center"
                style={{
                  background: genap
                    ? "linear-gradient(120deg, var(--accent) 0%, var(--accent-deep, var(--accent-hover)) 100%)"
                    : "linear-gradient(120deg, var(--accent-hover) 0%, var(--accent) 100%)",
                }}
              >
                {/* Ikon besar samar sebagai tekstur latar, bukan konten.
                    Slide yang punya foto memakainya hanya di layar kecil,
                    tempat foto 3.6:1 akan terpotong terlalu parah. */}
                <Icon
                  className={`pointer-events-none absolute -right-6 -bottom-8 w-48 h-48 opacity-[0.10] text-[var(--accent-on)] ${
                    s.img ? "sm:hidden" : ""
                  }`}
                  aria-hidden="true"
                />

                {s.img && (
                  <>
                    <img
                      src={s.img}
                      alt=""
                      aria-hidden="true"
                      loading="lazy"
                      className="hidden sm:block absolute inset-0 w-full h-full object-cover object-right"
                    />
                    {/* Scrim: foto apa pun boleh berubah, teks putih di kiri
                        tetap wajib terbaca. Gradien berhenti di tengah supaya
                        produk di kanan tidak ikut tertutup. Poster yang sudah
                        bertulisan tidak perlu — scrim justru menutupinya. */}
                    {!s.baked && (
                      <div
                        aria-hidden="true"
                        className="hidden sm:block absolute inset-0 bg-gradient-to-r from-[var(--accent)] via-[var(--accent)]/85 to-transparent"
                      />
                    )}
                  </>
                )}

                {/* Poster bertulisan jadi satu bidang klik utuh: tidak ada
                    tombol yang bisa menabrak teks yang sudah ada di gambar. */}
                {s.baked && (
                  <Klik
                    {...propKlik}
                    aria-label={s.cta}
                    tabIndex={i === aktif ? 0 : -1}
                    className="hidden sm:block absolute inset-0 z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-white"
                  />
                )}

                {/* Di layar kecil fotonya disembunyikan, jadi teks app tetap
                    dipakai sebagai cadangan — tidak ada info yang hilang. */}
                <div
                  className={`relative max-w-xl ${s.baked ? "sm:hidden" : ""}`}
                >
                  <div className="flex items-center gap-2 mb-3">
                    <span className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-[var(--accent-on)]" />
                    </span>
                    <span className="mono text-[10px] uppercase tracking-widest text-[var(--accent-on)] opacity-80">
                      {s.eyebrow}
                    </span>
                  </div>

                  <h2 className="font-headline text-xl sm:text-2xl font-bold text-[var(--accent-on)] leading-tight">
                    {s.title}
                  </h2>
                  <p className="text-sm text-[var(--accent-on)] opacity-85 mt-2 leading-relaxed">
                    {s.desc}
                  </p>

                  <Klik
                    {...propKlik}
                    tabIndex={i === aktif ? 0 : -1}
                    className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded bg-[var(--accent-on)] text-[var(--accent)] text-sm font-semibold hover:opacity-90 shadow-sm hover:shadow-md transition-all"
                  >
                    {s.cta}
                    <ArrowRight className="w-4 h-4" />
                  </Klik>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Panah: muncul saat kursor di atas carousel, tetap bisa dicapai
          keyboard karena hanya opacity yang berubah. */}
      <button
        type="button"
        onClick={() => ke(aktif - 1)}
        aria-label="Slide sebelumnya"
        className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/25 hover:bg-black/40 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>
      <button
        type="button"
        onClick={() => ke(aktif + 1)}
        aria-label="Slide berikutnya"
        className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/25 hover:bg-black/40 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
      >
        <ChevronRight className="w-5 h-5" />
      </button>

      {/* Titik penanda */}
      <div className="absolute bottom-4 left-6 sm:left-10 flex items-center gap-2">
        {SLIDES.map((s, i) => (
          <button
            key={s.mode || s.href}
            type="button"
            onClick={() => ke(i)}
            aria-label={`Ke slide ${i + 1}: ${s.title}`}
            aria-current={i === aktif}
            className={`h-1.5 rounded-full transition-all ${
              i === aktif ? "w-6 bg-white" : "w-1.5 bg-white/45 hover:bg-white/70"
            }`}
          />
        ))}
      </div>
    </div>
  );
}

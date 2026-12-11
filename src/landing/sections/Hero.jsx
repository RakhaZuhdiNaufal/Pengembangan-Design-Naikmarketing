import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import GlowOrb from "../primitives/GlowOrb.jsx";
import ScanlineGrid from "../primitives/ScanlineGrid.jsx";
import SafeImage from "../primitives/SafeImage.jsx";
import SampleAdCard from "../primitives/SampleAdCard.jsx";
import HowItWorks from "./HowItWorks.jsx";

import { CONFIG } from "../../config.js";
const CTA_HREF = CONFIG.paymentUrl;

export default function Hero() {
  return (
    <section
      id="top"
      className="relative min-h-[100svh] flex flex-col justify-center pt-32 pb-20 sm:pt-40 sm:pb-28 overflow-hidden transition-colors duration-300"
    >
      {/* Mockup jadi latar belakang penuh */}
      <div className="absolute top-20 bottom-0 right-0 w-full lg:w-[68%] z-0 pointer-events-none">
        <DesignNaikmarketingMockup />
      </div>
      {/* Scrim supaya teks tetap terbaca di atas latar */}
      <div
        className="absolute inset-0 z-[1] pointer-events-none backdrop-blur-[2px]
                   bg-white/95 dark:bg-[#0a0405]/95
                   lg:bg-white/80 lg:dark:bg-[#0a0405]/80 lg:backdrop-blur-0
                   lg:[mask-image:linear-gradient(to_right,black_0%,black_45%,transparent_85%)]"
      />
      <div
        className="absolute inset-x-0 bottom-0 h-[52%] z-[1] pointer-events-none
                   bg-gradient-to-t from-white via-white/95 to-transparent
                   dark:from-[#0a0405] dark:via-[#0a0405]/95 dark:to-transparent"
      />

      <GlowOrb
        size={600}
        className="-top-40 -left-40"
        color="rgba(var(--accent-rgb),0.18)"
      />
      <GlowOrb
        size={520}
        className="top-20 right-[-160px]"
        color="rgba(var(--accent-rgb),0.18)"
      />
      <ScanlineGrid />

      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="h-display text-slate-900 dark:text-[var(--text)]">
            Desain Profesional
            <br className="hidden sm:block" />{" "}
            <span className="text-grad-red">dalam Hitungan Detik</span>
          </h2>

          <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-[var(--text-muted)] leading-relaxed max-w-lg text-balance">
            Tanpa designer, tanpa tool mahal, tanpa nunggu revisi. Hasilnya
            langsung siap pakai untuk feed, ads, dan branding.
          </p>

          <div className="mt-7 flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <a
              href="#harga"
              className="btn-cta !py-3 !px-4 !text-xs sm:!text-sm"
            >
              Ambil Early Access
            </a>
            <a
              href="/showcase"
              className="btn-cta-ghost !py-3 !px-4 !text-xs sm:!text-sm"
            >
              Lihat Hasil
            </a>
          </div>

        </div>
      </div>

      <div className="relative z-10 w-full">
        <HowItWorks />
      </div>

      <ScrollCue />
    </section>
  );
}

function ScrollCue() {
  return (
    <button
      type="button"
      aria-label="Scroll ke bawah"
      onClick={() =>
        window.scrollBy({ top: window.innerHeight * 0.9, behavior: "smooth" })
      }
      className="group absolute bottom-6 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-1.5
                 text-slate-500 dark:text-[var(--text-dim)] hover:text-[var(--accent)]
                 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]
                 rounded-full px-3 py-2 transition-colors"
    >
      <span className="text-[10px] font-mono uppercase tracking-widest">
        Scroll
      </span>
      <span
        className="flex items-center justify-center w-7 h-7 rounded-full border border-current
                   motion-safe:animate-bounce"
      >
        <ChevronDown className="w-4 h-4" strokeWidth={2.2} />
      </span>
    </button>
  );
}

const DEMOS = [
  {
    brand: "AuraSkin",
    headline: "Premium Sunscreen SPF 50",
    style: "Minimal Clean",
    accent: "#f472b6",
    results: [
      "/landing/ads-1x1/ig-01.jpg",
      "/landing/ads-1x1/ig-13.jpg",
      "/landing/ads-9x16/vert-02.jpg",
      "/landing/ads-typography/typo-11.jpg",
      "/landing/ads-1x1/ig-08.jpg",
    ],
  },
  {
    brand: "GoldHeritage",
    headline: "24K Pendant — Eid Edition",
    style: "Luxury Premium",
    accent: "#ca8a04",
    results: [
      "/landing/ads-1x1/ig-10.jpg",
      "/landing/ads-typography/typo-12.jpg",
      "/landing/ads-1x1/ig-04.jpg",
      "/landing/ads-9x16/vert-06.jpg",
      "/landing/ads-1x1/ig-08.jpg",
    ],
  },
  {
    brand: "AutoLux",
    headline: "Sedan 2026 — Hybrid Engine",
    style: "Dark Neon",
    accent: "#3b82f6",
    results: [
      "/landing/ads-1x1/ig-19.jpg",
      "/landing/ads-1x1/ig-20.jpg",
      "/landing/ads-16x9/yt-14.jpg",
      "/landing/ads-typography/typo-07.jpg",
      "/landing/ads-9x16/vert-19.jpg",
    ],
  },
  {
    brand: "ModeKita",
    headline: "Drop SS26 — Editorial Series",
    style: "Dark Editorial",
    accent: "#dc2626",
    results: [
      "/landing/ads-1x1/ig-04.jpg",
      "/landing/ads-typography/typo-13.jpg",
      "/landing/ads-1x1/ig-10.jpg",
      "/landing/ads-9x16/vert-01.jpg",
      "/landing/ads-1x1/ig-17.jpg",
    ],
  },
  {
    brand: "HomeNest",
    headline: "Walnut Dining Table",
    style: "Warm & Cozy",
    accent: "#92400e",
    results: [
      "/landing/ads-1x1/ig-11.jpg",
      "/landing/ads-1x1/ig-12.jpg",
      "/landing/ads-9x16/vert-08.jpg",
      "/landing/ads-typography/typo-06.jpg",
      "/landing/ads-1x1/ig-13.jpg",
    ],
  },
];

const CYCLE_MS = 6000;

function DesignNaikmarketingMockup() {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const t = setInterval(
      () => setIdx((i) => (i + 1) % DEMOS.length),
      CYCLE_MS,
    );
    return () => clearInterval(t);
  }, []);

  return (
    <div className="absolute inset-0 overflow-hidden">
      <ResultCollage key={idx} demo={DEMOS[idx]} />

      <div className="absolute inset-0 grid-bg grid-bg-fade opacity-20 pointer-events-none" />
    </div>
  );
}

function ResultCollage({ demo }) {
  const cards = [
    {
      src: demo.results[0],
      pos: { left: "50%", top: "50%" },
      rot: "-2deg",
      w: "52%",
      z: 30,
      delay: 0,
      accent: true,
    },
    {
      src: demo.results[1],
      pos: { left: "18%", top: "28%" },
      rot: "-10deg",
      w: "24%",
      z: 20,
      delay: 0.15,
    },
    {
      src: demo.results[2],
      pos: { left: "82%", top: "32%" },
      rot: "8deg",
      w: "20%",
      z: 20,
      delay: 0.25,
    },
    {
      src: demo.results[3],
      pos: { left: "22%", top: "78%" },
      rot: "6deg",
      w: "22%",
      z: 20,
      delay: 0.35,
    },
    {
      src: demo.results[4],
      pos: { left: "80%", top: "78%" },
      rot: "-7deg",
      w: "24%",
      z: 20,
      delay: 0.45,
    },
  ];

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center overflow-hidden bg-white/50 dark:bg-transparent">
      <div className="absolute inset-0 grid-bg opacity-40 pointer-events-none" />

      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `radial-gradient(ellipse at center, ${demo.accent}30 0%, transparent 60%)`,
        }}
      />

      <div
        className="absolute inset-x-0 h-32 holo-grid-sweep pointer-events-none"
        style={{
          background: `linear-gradient(180deg, transparent, ${demo.accent}40 50%, transparent)`,
          backgroundSize: "100% 8px",
          backgroundImage: `repeating-linear-gradient(180deg, transparent 0 6px, ${demo.accent}30 6px 7px)`,
        }}
      />

      {cards.map((c, i) => (
        <div
          key={i}
          className="absolute result-float-in rounded-xl overflow-hidden border-2 border-white dark:border-[var(--bg-panel)] shadow-2xl"
          style={{
            left: c.pos.left,
            top: c.pos.top,
            width: c.w,
            zIndex: c.z,
            animationDelay: `${c.delay}s`,
            "--rest": `translate(-50%, -50%) rotate(${c.rot})`,
            boxShadow: c.accent
              ? `0 25px 60px -10px ${demo.accent}80, 0 0 30px ${demo.accent}40, inset 0 0 0 1px rgba(255,255,255,0.1)`
              : "0 18px 40px -8px rgba(0,0,0,0.7), 0 0 1px rgba(255,255,255,0.1)",
          }}
        >
          <div className="aspect-square bg-slate-100 dark:bg-[var(--bg-deep)]">
            <SafeImage
              src={c.src}
              alt={`Contoh hasil ${CONFIG.brandName} variant ${i + 1}`}
              className="w-full h-full object-cover"
              fallback={<SampleAdCard ratio="1/1" variant={i + 1} />}
              priority={i < 3}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

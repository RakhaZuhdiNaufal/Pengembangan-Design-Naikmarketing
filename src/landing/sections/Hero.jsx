import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Sparkles,
  Play,
  Layers,
  ShieldCheck,
  Image as ImageIcon,
  Youtube,
  Megaphone,
  PencilLine,
  ScanFace,
  UtensilsCrossed,
  MousePointer2,
  Wand2,
} from "lucide-react";
import GlowOrb from "../primitives/GlowOrb.jsx";
import ScanlineGrid from "../primitives/ScanlineGrid.jsx";
import SafeImage from "../primitives/SafeImage.jsx";
import SampleAdCard from "../primitives/SampleAdCard.jsx";

import { CONFIG } from "../../config.js";
const CTA_HREF = CONFIG.paymentUrl;

export default function Hero() {
  return (
    <section
      id="top"
      className="relative min-h-[100svh] flex items-center pt-32 pb-20 sm:pt-40 sm:pb-28 overflow-hidden transition-colors duration-300"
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
      <div className="absolute inset-x-0 bottom-0 h-40 z-[1] pointer-events-none bg-gradient-to-t from-white dark:from-[var(--bg-deep)] to-transparent" />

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
            Tanpa Designer, Buat Konten Ala{" "}
            <span className="text-grad-red">Desain Grafis Profesional</span>
            <br className="hidden sm:block" /> dalam Hitungan Detik
          </h2>

          <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-[var(--text-muted)] leading-relaxed max-w-lg">
            Generate{" "}
            <span className="text-slate-900 dark:text-[var(--text)] font-medium">
              desain iklan profesional
            </span>{" "}
            untuk feed, ads, dan branding hanya dalam beberapa detik. Tanpa
            belajar desain, tanpa langganan tool mahal, tanpa nunggu revisi tiga
            hari.
          </p>

          <div className="mt-7 flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <a
              href="#harga"
              className="btn-cta !py-3 !px-4 !text-xs sm:!text-sm"
            >
              <Sparkles className="w-4 h-4" />
              Ambil Early Access - Rp {CONFIG.price}
            </a>
            <a
              href="#contoh"
              className="btn-cta-ghost !py-3 !px-4 !text-xs sm:!text-sm"
            >
              <Play className="w-4 h-4" />
              Lihat Hasil Generate
            </a>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-[var(--text-dim)]">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent)]" />{" "}
              Sekali bayar — seumur hidup
            </span>
            <span className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[var(--accent)]" /> 12 mode
              kreatif
            </span>
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" /> 48+
              kategori siap pakai
            </span>
          </div>
        </div>
      </div>
    </section>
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

const PHASES = [
  { name: "cursor-brand", at: 0 },
  { name: "cursor-style", at: 1500 },
  { name: "cursor-ratio", at: 3000 },
  { name: "cursor-gen", at: 4400 },
  { name: "clicking", at: 5400 },
  { name: "dissolving", at: 5800 },
  { name: "results", at: 6700 },
  { name: "reset", at: 12500 },
];
const CYCLE_MS = 13500;

const PHASE_TARGET = {
  "cursor-brand": "brand",
  "cursor-style": "style",
  "cursor-ratio": "ratio",
  "cursor-gen": "gen",
  clicking: "gen",
  dissolving: "gen",
};

function DesignNaikmarketingMockup() {
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState("cursor-brand");

  useEffect(() => {
    setPhase("cursor-brand");
    const timers = PHASES.map((p) => setTimeout(() => setPhase(p.name), p.at));
    const nextDemo = setTimeout(
      () => setIdx((i) => (i + 1) % DEMOS.length),
      CYCLE_MS,
    );
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(nextDemo);
    };
  }, [idx]);

  const d = DEMOS[idx];
  const inStudio = [
    "cursor-brand",
    "cursor-style",
    "cursor-ratio",
    "cursor-gen",
    "clicking",
  ].includes(phase);
  const isDissolving = phase === "dissolving";
  const inResults = phase === "results" || phase === "reset";

  return (
    <div className="absolute inset-0 overflow-hidden">
      {(inStudio || isDissolving) && (
        <div
          key={`studio-${idx}`}
          className={`absolute inset-0 studio-reveal ${isDissolving ? "pixel-shatter" : ""}`}
        >
          <StudioUI demo={d} phase={phase} />
        </div>
      )}

      {isDissolving && (
        <div
          className="absolute inset-x-0 top-0 h-16 dissolve-scanline pointer-events-none z-30"
          style={{
            background:
              "linear-gradient(180deg, transparent, rgba(var(--accent-rgb),0.6), transparent)",
            boxShadow: "0 0 40px rgba(var(--accent-rgb),0.8)",
          }}
        />
      )}

      {isDissolving && (
        <div
          className="absolute z-30 pointer-events-none gen-burst rounded-full"
          style={{
            left: "80%",
            top: "92%",
            width: 40,
            height: 40,
            transform: "translate(-50%, -50%)",
            background: `radial-gradient(circle, ${d.accent} 0%, transparent 70%)`,
          }}
        />
      )}

      {inResults && <ResultCollage key={`res-${idx}`} demo={d} />}

      <div className="absolute inset-0 grid-bg grid-bg-fade opacity-20 pointer-events-none" />
    </div>
  );
}

function StudioUI({ demo: d, phase }) {
  const mainRef = useRef(null);
  const brandRef = useRef(null);
  const styleRef = useRef(null);
  const ratioRef = useRef(null);
  const genRef = useRef(null);
  const [cursor, setCursor] = useState(null);

  const hl = {
    brand: phase === "cursor-brand",
    style: phase === "cursor-style",
    ratio: phase === "cursor-ratio",
    gen: phase === "cursor-gen" || phase === "clicking",
  };

  useLayoutEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    const key = PHASE_TARGET[phase] || "brand";
    const targetEl = {
      brand: brandRef,
      style: styleRef,
      ratio: ratioRef,
      gen: genRef,
    }[key]?.current;
    if (!targetEl) return;
    const compute = () => {
      const c = main.getBoundingClientRect();
      const r = targetEl.getBoundingClientRect();
      if (!c.width || !r.width) return;
      const isBtn = key === "gen";
      const x =
        r.left - c.left + (isBtn ? r.width / 2 : Math.min(r.width * 0.22, 38));
      const y = r.top - c.top + r.height / 2;
      setCursor({ x, y });
    };
    compute();
    window.addEventListener("resize", compute);
    return () => window.removeEventListener("resize", compute);
  }, [phase, d]);

  return (
    <div className="absolute inset-0 flex flex-col bg-white dark:bg-[#0a0405] text-slate-900 dark:text-white transition-colors duration-300">
      {/* Browser chrome */}
      <div className="flex items-center gap-2 px-3 py-2 bg-slate-100 dark:bg-[#1a0d0e] border-b border-slate-200 dark:border-[var(--border)] shrink-0 transition-colors duration-300">
        <div className="flex gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-red-400 dark:bg-red-500" />
          <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 dark:bg-yellow-500" />
          <span className="w-2.5 h-2.5 rounded-full bg-green-400 dark:bg-green-500" />
        </div>
        <div className="flex-1 mx-3 px-2.5 py-0.5 rounded-md bg-white dark:bg-[var(--bg-deep)] border border-slate-200 dark:border-[var(--border)] text-[9px] font-mono text-slate-500 dark:text-[var(--text-mut)] text-center transition-colors duration-300">
          🔒 Design Naikmarketing
        </div>
        <span className="text-[9px] font-mono text-[var(--accent)] uppercase tracking-widest">
          ● LIVE
        </span>
      </div>

      <div className="flex flex-1 min-h-0">
        {/* Sidebar */}
        <div className="w-9 sm:w-11 bg-slate-50 dark:bg-[#150506] border-r border-slate-200 dark:border-[var(--border)] flex flex-col items-center py-2 gap-1.5 shrink-0 transition-colors duration-300">
          <div className="w-7 h-7 rounded-md bg-[var(--accent)] flex items-center justify-center text-white font-black text-[10px] shadow-[0_0_10px_rgba(var(--accent-rgb),0.55)]">
            F
          </div>
          <div className="w-7 h-px bg-slate-200 dark:bg-[var(--border)] my-0.5" />
          <SideIcon icon={ImageIcon} active />
          <SideIcon icon={Youtube} />
          <SideIcon icon={Megaphone} />
          <SideIcon icon={PencilLine} />
          <SideIcon icon={ScanFace} />
          <SideIcon icon={UtensilsCrossed} />
        </div>

        {/* Main content */}
        <div ref={mainRef} className="flex-1 relative">
          <div className="absolute inset-0 p-3 sm:p-4 bg-white dark:bg-transparent">
            <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400 dark:text-[var(--text-dim)] mb-1">
              / Banner Generator
            </div>
            <div className="text-sm font-bold mb-3">{d.headline}</div>

            <div className="space-y-2">
              <FormRow
                label="BRAND"
                value={d.brand}
                active={hl.brand}
                fieldRef={brandRef}
              />
              <FormRow label="HEADLINE" value={d.headline} />
              <FormRow
                label="STYLE"
                value={d.style}
                dropdown
                active={hl.style}
                accent={d.accent}
                fieldRef={styleRef}
              />
              <FormRow
                label="RATIO"
                value="1:1 Instagram"
                dropdown
                active={hl.ratio}
                accent={d.accent}
                fieldRef={ratioRef}
              />
            </div>

            <div className="mt-3 flex items-center gap-2">
              <div className="text-[8px] font-mono uppercase tracking-widest text-slate-500 dark:text-[var(--text-dim)]">
                COLOR
              </div>
              <span
                className="w-4 h-4 rounded border border-slate-200 dark:border-[var(--border)]"
                style={{ background: d.accent }}
              />
              <span className="w-4 h-4 rounded border border-slate-200 dark:border-[var(--border)] bg-white" />
            </div>

            <button
              ref={genRef}
              className={`absolute bottom-3 sm:bottom-4 right-3 sm:right-4 px-5 py-2 rounded-md bg-gradient-to-b from-[var(--accent)] to-[var(--accent-deep)] text-white text-xs font-bold flex items-center gap-1.5 border border-white/20 transition-all duration-200 ${
                hl.gen
                  ? "shadow-[0_0_24px_rgba(var(--accent-rgb),0.7)] scale-105"
                  : "shadow-md"
              } ${phase === "clicking" ? "scale-95" : ""}`}
            >
              <Sparkles className="w-3.5 h-3.5" strokeWidth={2.5} />
              Generate
            </button>
          </div>

          {/* Cursor */}
          <div
            className="absolute z-40 pointer-events-none"
            style={{
              left: cursor ? `${cursor.x}px` : "22%",
              top: cursor ? `${cursor.y}px` : "22%",
              transform: "translate(-2px, -2px)",
              opacity: cursor ? 1 : 0,
              transition:
                "left 0.7s cubic-bezier(0.4, 0, 0.2, 1), top 0.7s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s ease",
            }}
          >
            <MousePointer2
              className="w-4 h-4 text-slate-800 dark:text-white drop-shadow-[0_2px_3px_rgba(0,0,0,0.4)] dark:drop-shadow-[0_2px_3px_rgba(0,0,0,0.7)]"
              strokeWidth={2.2}
              fill="currentColor"
            />
            {phase === "clicking" && (
              <div
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full cursor-click-pulse"
                style={{
                  background: `radial-gradient(circle, ${d.accent} 0%, transparent 70%)`,
                }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function SideIcon({ icon: Icon, active }) {
  return (
    <div
      className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors duration-200 ${
        active
          ? "bg-[var(--accent-soft)] text-[var(--accent)] border border-slate-200 dark:border-[var(--border-strong)]"
          : "text-slate-400 dark:text-[var(--text-dim)]"
      }`}
    >
      <Icon className="w-3.5 h-3.5" strokeWidth={2} />
    </div>
  );
}

function FormRow({ label, value, dropdown, active, accent, fieldRef }) {
  return (
    <div>
      <div className="text-[8px] font-mono uppercase tracking-widest text-slate-500 dark:text-[var(--text-dim)] mb-0.5">
        {label}
      </div>
      <div
        ref={fieldRef}
        className={`flex items-center gap-1 px-2 py-1.5 rounded-md bg-slate-50 dark:bg-[var(--bg-deep)] text-[10px] transition-all duration-200 ${
          active
            ? "border ring-2 shadow-sm"
            : "border border-slate-200 dark:border-[var(--border)]"
        }`}
        style={
          active
            ? {
                borderColor: accent || "#ef4444",
                "--tw-ring-color": (accent || "#ef4444") + "40",
              }
            : {}
        }
      >
        <span className="flex-1 truncate text-slate-800 dark:text-[var(--text)]">
          {value}
        </span>
        {dropdown && (
          <span className="text-slate-400 dark:text-[var(--text-dim)]">▾</span>
        )}
      </div>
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

      <div
        className="absolute top-3 left-1/2 -translate-x-1/2 result-float-in px-3 py-1 rounded-full backdrop-blur-md border border-slate-200 dark:border-transparent z-40 bg-white/80 dark:bg-transparent"
        style={{
          animationDelay: "0.6s",
          background: `${demo.accent}15`,
          borderColor: `${demo.accent}40`,
          "--rest": "translate(-50%, 0) rotate(0)",
        }}
      >
        <span
          className="text-[10px] font-mono uppercase tracking-widest font-bold"
          style={{ color: demo.accent }}
        >
          ✨ {demo.brand} · ready
        </span>
      </div>
    </div>
  );
}

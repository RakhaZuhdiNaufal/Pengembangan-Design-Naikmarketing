import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  Image,
  Youtube,
  Megaphone,
  PencilLine,
  ScanFace,
  UtensilsCrossed,
  Wand2,
  Settings,
  Sparkles,
  DollarSign,
  GalleryHorizontalEnd,
  HandCoins,
  Sparkles as LogoIcon,
  Shirt,
  Star,
  Film,
  ChevronRight,
  Store,
  Grid3x3,
} from "lucide-react";
import ThemeToggle from "./ThemeToggle.jsx";
import { CONFIG } from "../config.js";

const MODES = [
  { id: "banner", icon: Image, label: "Design Feeds" },
  { id: "carousel", icon: GalleryHorizontalEnd, label: "Carousel Feeds" },
  { id: "gridfeed", icon: Grid3x3, label: "9 Feed Konsisten" },
  { id: "thumbnail", icon: Youtube, label: "Youtube" },
  { id: "typography", icon: Megaphone, label: "Ads" },
  { id: "copywriting", icon: PencilLine, label: "Copy Writing" },
  { id: "facecard", icon: ScanFace, label: "Face Card" },
  { id: "menufb", icon: UtensilsCrossed, label: "Menu F&B" },
];

const AFFILIATE_MODES = [
  {
    id: "logoaffiliate",
    icon: LogoIcon,
    label: "Logo",
    desc: "Logo brand + brand mockup",
  },
  {
    id: "tryonaffiliate",
    icon: Shirt,
    label: "Try-On Produk",
    desc: "Try-on / wear-test image",
  },
  {
    id: "reviewaffiliate",
    icon: Star,
    label: "Review Produk",
    desc: "Banner review high-converting",
  },
  {
    id: "storyboardaffiliate",
    icon: Film,
    label: "Storyboard Affiliate",
    desc: "Storyboard board scene-by-scene",
  },
];

const AFFILIATE_IDS = AFFILIATE_MODES.map((m) => m.id);

export default function Sidebar({
  mode,
  onChangeMode,
  onOpenDemo,
  onOpenTutorial,
  onOpenSettings,
  onOpenAffiliateProgram,
  onOpenReseller,
}) {
  const [affiliateOpen, setAffiliateOpen] = useState(false);
  const [flyoutPos, setFlyoutPos] = useState({ top: 0, left: 0 });
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== "undefined" && window.innerWidth < 768,
  );
  const affiliateRef = useRef(null);
  const buttonRef = useRef(null);
  const flyoutRef = useRef(null);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (affiliateOpen && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setFlyoutPos({
        top: Math.max(8, Math.min(rect.top, window.innerHeight - 300)),
        left: Math.max(8, Math.min(rect.right + 12, window.innerWidth - 288)),
      });
    }
  }, [affiliateOpen]);

  useEffect(() => {
    if (!affiliateOpen) return;
    const onDoc = (e) => {
      const inButton =
        affiliateRef.current && affiliateRef.current.contains(e.target);
      const inFlyout =
        flyoutRef.current && flyoutRef.current.contains(e.target);
      if (!inButton && !inFlyout) setAffiliateOpen(false);
    };
    const onScroll = () => {
      if (buttonRef.current) {
        const rect = buttonRef.current.getBoundingClientRect();
        setFlyoutPos({
          top: Math.max(8, Math.min(rect.top, window.innerHeight - 300)),
          left: Math.max(8, Math.min(rect.right + 12, window.innerWidth - 288)),
        });
      }
    };
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [affiliateOpen]);

  const isAffiliateActive = AFFILIATE_IDS.includes(mode);

  const getBtnClass = (isActive) => `
    flex items-center gap-3 w-full px-3.5 py-3 rounded-xl transition-all duration-200 shrink-0 text-left
    ${
      isActive
        ? "bg-[var(--accent)] text-white shadow-md font-semibold"
        : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[var(--bg-elev)] hover:text-slate-900 dark:hover:text-white border border-transparent font-medium"
    }
  `;

  const affiliateMenuInner = (
    <>
      <div className="px-4 py-3 border-b border-slate-100 dark:border-[var(--border)] bg-slate-50 dark:bg-[var(--bg-panel)]">
        <div className="text-[10px] font-bold font-mono uppercase tracking-widest text-[var(--accent)] flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" />
          Affiliate Studio
        </div>
        <div className="text-[10px] text-slate-500 dark:text-[var(--text-dim)] mt-1 font-medium">
          {AFFILIATE_MODES.length} tools eksklusif marketer
        </div>
      </div>
      <div className="p-2 bg-white dark:bg-[var(--bg-deep)]">
        {AFFILIATE_MODES.map((a) => {
          const Icon = a.icon;
          const active = mode === a.id;
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => {
                onChangeMode(a.id);
                setAffiliateOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors text-left mb-1 last:mb-0 ${
                active
                  ? "bg-[var(--accent)] text-white shadow-sm"
                  : "hover:bg-slate-50 dark:hover:bg-[var(--bg-elev)]"
              }`}
            >
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 shadow-sm ${
                  active
                    ? "bg-white/20 text-white"
                    : "bg-white dark:bg-[var(--bg-panel)] border border-slate-200 dark:border-[var(--border)] text-slate-500 dark:text-slate-400"
                }`}
              >
                <Icon className="w-4.5 h-4.5" />
              </div>
              <div className="flex-1 min-w-0">
                <div
                  className={`text-sm font-semibold leading-tight ${active ? "text-white" : "text-slate-700 dark:text-[var(--text)]"}`}
                >
                  {a.label}
                </div>
                <div
                  className={`text-[11px] mt-0.5 truncate ${active ? "text-white/80" : "text-slate-500 dark:text-[var(--text-dim)]"}`}
                >
                  {a.desc}
                </div>
              </div>
              <ChevronRight
                className={`w-4 h-4 shrink-0 ${active ? "text-white" : "text-slate-300 dark:text-[var(--text-dim)]"}`}
              />
            </button>
          );
        })}
      </div>
    </>
  );

  return (
    <aside
      className="bg-white dark:bg-[var(--bg-panel)] border-r border-slate-200 dark:border-[var(--border)] w-[250px] shrink-0 flex flex-col pt-5 pb-5 px-3 gap-1.5 sticky top-14 self-start z-40 lg:top-0 overflow-y-auto transition-colors duration-300 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none']"
      style={{
        height: "calc(100dvh - 3.5rem)",
        paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))",
      }}
    >
      {/* Brand Header */}
      <div className="w-full flex items-center gap-3 px-2 mb-4 shrink-0">
        <div className="w-11 h-11 bg-white dark:bg-slate-900 shadow-sm border border-slate-200 dark:border-slate-800 rounded-lg flex items-center justify-center p-1 shrink-0">
          <img
            src={CONFIG.logoUrl}
            alt={CONFIG.brandName}
            className="w-full h-full object-contain"
            onError={(e) => {
              e.currentTarget.style.display = "none";
              const parent = e.currentTarget.parentElement;
              if (parent && !parent.querySelector(".logo-fallback")) {
                const fb = document.createElement("span");
                fb.className =
                  "logo-fallback w-full h-full bg-[var(--accent)] flex items-center justify-center text-white font-black text-sm rounded-md";
                fb.textContent = CONFIG.brandName?.charAt(0) || "D";
                parent.appendChild(fb);
              }
            }}
          />
        </div>
        <span className="font-extrabold text-[15px] text-slate-900 dark:text-white tracking-tight truncate">
          {CONFIG.brandName || "Studio"}
        </span>
      </div>

      <div className="text-[10px] font-bold font-mono uppercase tracking-widest text-slate-400 dark:text-[var(--text-dim)] px-2 mb-1 mt-1">
        Menu Utama
      </div>

      {MODES.map((m) => {
        const Icon = m.icon;
        const active = mode === m.id;
        return (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              onChangeMode(m.id);
              setAffiliateOpen(false);
            }}
            className={getBtnClass(active)}
          >
            <Icon
              className="w-[22px] h-[22px] shrink-0"
              strokeWidth={active ? 2.5 : 2}
            />
            <span className="text-[14px] truncate">{m.label}</span>
          </button>
        );
      })}

      <div className="w-full h-px bg-slate-100 dark:bg-[var(--border)] my-2 shrink-0" />

      <button onClick={onOpenDemo} className={getBtnClass(false)}>
        <Wand2 className="w-[22px] h-[22px] shrink-0" />
        <span className="text-[14px] truncate">Randomize Demo</span>
      </button>

      {CONFIG.showResellerTier && CONFIG.resellerPaymentUrl && (
        <button
          onClick={onOpenReseller}
          className={`${getBtnClass(false)} mt-1.5`}
        >
          <Store className="w-[22px] h-[22px] shrink-0" />
          <span className="text-[14px] truncate">Hak Jual Kembali</span>
        </button>
      )}

      <button
        onClick={onOpenSettings}
        className={`${getBtnClass(false)} mt-1.5 mb-2`}
      >
        <Settings className="w-[22px] h-[22px] shrink-0" />
        <span className="text-[14px] truncate">Pengaturan</span>
      </button>
    </aside>
  );
}

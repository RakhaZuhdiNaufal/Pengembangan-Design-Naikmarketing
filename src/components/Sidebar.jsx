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
  LayoutDashboard,
} from "lucide-react";
import ThemeToggle from "./ThemeToggle.jsx";
import { CONFIG } from "../config.js";

// Diekspor supaya Dashboard memakai daftar yang sama persis — kalau mode
// ditambah/diubah, cukup di sini, tidak ada salinan kedua yang bisa basi.
// `desc` dipakai kartu di dashboard. Tiap mode punya kalimatnya sendiri —
// deskripsi seragam seperti "buat prompt siap pakai" tidak membantu memilih.
export const MODES = [
  {
    id: "banner",
    icon: Image,
    label: "Design Feeds",
    desc: "Feed produk dari detail brand",
  },
  {
    id: "carousel",
    icon: GalleryHorizontalEnd,
    label: "Carousel Feeds",
    desc: "Rangkaian slide beralur cerita",
  },
  {
    id: "gridfeed",
    icon: Grid3x3,
    label: "9 Feed Konsisten",
    desc: "Sembilan feed, satu campaign",
  },
  {
    id: "thumbnail",
    icon: Youtube,
    label: "Youtube",
    desc: "Thumbnail video pengundang klik",
  },
  {
    id: "typography",
    icon: Megaphone,
    label: "Ads",
    desc: "Iklan tipografi premium",
  },
  {
    id: "copywriting",
    icon: PencilLine,
    label: "Copy Writing",
    desc: "Naskah iklan & caption",
  },
  {
    id: "facecard",
    icon: ScanFace,
    label: "Face Card",
    desc: "Analisa wajah editorial",
  },
  {
    id: "menufb",
    icon: UtensilsCrossed,
    label: "Menu F&B",
    desc: "Poster menu makanan & minuman",
  },
];

export const AFFILIATE_MODES = [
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
  collapsed = false,
  drawer = false,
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

  // Saat terlipat tombol jadi kotak ikon di tengah; label disembunyikan dan
  // dipindah ke atribut title supaya tetap bisa dikenali saat di-hover.
  const getBtnClass = (isActive) => `
    flex items-center gap-3 w-full ${collapsed ? "justify-center px-0" : "px-3.5"} py-3 rounded-xl transition-all duration-200 shrink-0 text-left
    ${
      isActive
        ? "bg-[var(--accent)] text-white shadow-md font-semibold"
        : "text-text-mut hover:bg-bg-elev hover:text-text border border-transparent font-medium"
    }
  `;

  const affiliateMenuInner = (
    <>
      <div className="px-4 py-3 border-b border-border bg-bg-elev">
        <div className="text-[10px] font-bold mono uppercase tracking-widest text-accent flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" />
          Affiliate Studio
        </div>
        <div className="text-[10px] text-text-dim mt-1 font-medium">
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
                  : "hover:bg-bg-elev"
              }`}
            >
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 shadow-sm ${
                  active
                    ? "bg-white/20 text-white"
                    : "bg-bg-panel border border-border text-text-mut"
                }`}
              >
                <Icon className="w-4.5 h-4.5" />
              </div>
              <div className="flex-1 min-w-0">
                <div
                  className={`text-sm font-semibold leading-tight ${active ? "text-white" : "text-text"}`}
                >
                  {a.label}
                </div>
                <div
                  className={`text-[11px] mt-0.5 truncate ${active ? "text-white/80" : "text-text-dim"}`}
                >
                  {a.desc}
                </div>
              </div>
              <ChevronRight
                className={`w-4 h-4 shrink-0 ${active ? "text-white" : "text-text-dim"}`}
              />
            </button>
          );
        })}
      </div>
    </>
  );

  return (
    <aside
      className={`bg-bg-panel border-r border-border ${
        collapsed ? "w-[76px]" : "w-[250px]"
      } shrink-0 flex flex-col pt-5 pb-5 px-3 gap-1.5 ${
        drawer ? "h-full shadow-2xl" : "sticky top-14 self-start lg:top-0"
      } z-40 overflow-y-auto overflow-x-hidden transition-all duration-300 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none']`}
      style={{
        // Sebagai laci tingginya diatur induknya (top-16 bottom-0); sebagai
        // kolom tetap ia menghitung sendiri terhadap tinggi layar.
        height: drawer ? "100%" : "calc(100dvh - 3.5rem)",
        paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))",
      }}
    >
      {/* Brand tidak ada di sini lagi: sudah pindah ke navbar paling atas,
          supaya identitas hanya muncul di satu tempat. */}

      {/* Jalan pulang ke dashboard. Sengaja di atas daftar mode dan dipisah
          garis, karena ia bukan salah satu mode generate. */}
      <button
        type="button"
        onClick={() => {
          onChangeMode("dashboard");
          setAffiliateOpen(false);
        }}
        className={getBtnClass(mode === "dashboard")}
        title="Dashboard"
      >
        <LayoutDashboard
          className="w-[22px] h-[22px] shrink-0"
          strokeWidth={mode === "dashboard" ? 2.5 : 2}
        />
        {!collapsed && <span className="text-[14px] truncate">Dashboard</span>}
      </button>

      <div className="w-full h-px bg-border my-2 shrink-0" />

      {!collapsed && (
        <div className="text-[10px] font-bold font-mono uppercase tracking-widest text-text-dim px-2 mb-1 mt-1">
          Menu Utama
        </div>
      )}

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
            title={m.label}
          >
            <Icon
              className="w-[22px] h-[22px] shrink-0"
              strokeWidth={active ? 2.5 : 2}
            />
            {!collapsed && (
              <span className="text-[14px] truncate">{m.label}</span>
            )}
          </button>
        );
      })}

      <div className="w-full h-px bg-border my-2 shrink-0" />

      <button
        onClick={onOpenDemo}
        className={getBtnClass(false)}
        title="Randomize Demo"
      >
        <Wand2 className="w-[22px] h-[22px] shrink-0" />
        {!collapsed && (
          <span className="text-[14px] truncate">Randomize Demo</span>
        )}
      </button>

      {CONFIG.showResellerTier && CONFIG.resellerPaymentUrl && (
        <button
          onClick={onOpenReseller}
          className={`${getBtnClass(false)} mt-1.5`}
          title="Hak Jual Kembali"
        >
          <Store className="w-[22px] h-[22px] shrink-0" />
          {!collapsed && (
            <span className="text-[14px] truncate">Hak Jual Kembali</span>
          )}
        </button>
      )}

      <button
        onClick={onOpenSettings}
        className={`${getBtnClass(false)} mt-1.5 mb-2`}
        title="Pengaturan"
      >
        <Settings className="w-[22px] h-[22px] shrink-0" />
        {!collapsed && <span className="text-[14px] truncate">Pengaturan</span>}
      </button>
    </aside>
  );
}

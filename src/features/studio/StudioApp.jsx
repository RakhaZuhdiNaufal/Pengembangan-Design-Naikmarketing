import {
  useState,
  useReducer,
  useMemo,
  useDeferredValue,
  useEffect,
  useRef,
  Suspense,
} from "react";
import {
  PlayCircle,
  Zap,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronLeft,
  ChevronRight,
  FileText,
  Image,
  Pencil,
  Sparkles,
} from "lucide-react";
import { Link, Navigate, Outlet, useMatch, useNavigate } from "react-router-dom";
import { CONFIG } from "../../config.js";
import { getDemoIcon } from "../../components/demoIcons.js";
import Sidebar from "../../components/Sidebar.jsx";
import StatusBar from "./StatusBar.jsx";
import MockupPreview from "./MockupPreview.jsx";
import PromptPanel from "./PromptPanel.jsx";
import DemoCategoryModal from "../../components/DemoCategoryModal.jsx";
import CarouselDemoModal from "../../components/CarouselDemoModal.jsx";
import MenuFBDemoModal from "../../components/MenuFBDemoModal.jsx";
import AffiliateDemoModal from "../../components/AffiliateDemoModal.jsx";
import TutorialModal from "../../components/TutorialModal.jsx";
import CopySuccessModal from "../../components/CopySuccessModal.jsx";
import ResellerModal from "../../components/ResellerModal.jsx";
import UpgradeModal from "../../components/UpgradeModal.jsx";
import { EmptyState, Loading } from "../../components/feedback.jsx";
import GeneratePanel from "../generations/GeneratePanel.jsx";
import GenerationResult from "../generations/GenerationResult.jsx";
import { NotificationBell } from "../notifications/NotificationsPage.jsx";
import Dashboard from "./Dashboard.jsx";
import BannerMode from "./modes/BannerMode.jsx";
import CarouselMode from "./modes/CarouselMode.jsx";
import CarouselOutput from "./CarouselOutput.jsx";
import GridFeedMode from "./modes/GridFeedMode.jsx";
import ThumbnailMode from "./modes/ThumbnailMode.jsx";
import TypographyMode from "./modes/TypographyMode.jsx";
import CopywritingMode from "./modes/CopywritingMode.jsx";
import FaceCardMode from "./modes/FaceCardMode.jsx";
import MenuFBMode from "./modes/MenuFBMode.jsx";
import LogoAffiliateMode from "./modes/LogoAffiliateMode.jsx";
import TryOnAffiliateMode from "./modes/TryOnAffiliateMode.jsx";
import ReviewAffiliateMode from "./modes/ReviewAffiliateMode.jsx";
import StoryboardAffiliateMode from "./modes/StoryboardAffiliateMode.jsx";
import { buildBanner, INITIAL_BANNER } from "./prompts/buildBanner.js";
import {
  generateCarouselPrompts,
  INITIAL_CAROUSEL,
} from "./prompts/buildCarousel.js";
import { buildGridFeed, INITIAL_GRIDFEED } from "./prompts/buildGridFeed.js";
import { buildThumbnail, INITIAL_THUMBNAIL } from "./prompts/buildThumbnail.js";
import {
  buildTypography,
  INITIAL_TYPOGRAPHY,
} from "./prompts/buildTypography.js";
import {
  buildCopywriting,
  INITIAL_COPYWRITING,
} from "./prompts/buildCopywriting.js";
import { buildFaceCard, INITIAL_FACECARD } from "./prompts/buildFaceCard.js";
import { buildMenuFB, INITIAL_MENU_FB } from "./prompts/buildMenuFB.js";
import {
  buildLogoAffiliate,
  INITIAL_LOGO_AFFILIATE,
} from "./prompts/buildLogoAffiliate.js";
import {
  buildTryOnAffiliate,
  INITIAL_TRYON_AFFILIATE,
} from "./prompts/buildTryOnAffiliate.js";
import {
  buildReviewAffiliate,
  INITIAL_REVIEW_AFFILIATE,
} from "./prompts/buildReviewAffiliate.js";
import {
  buildStoryboardAffiliate,
  INITIAL_STORYBOARD_AFFILIATE,
} from "./prompts/buildStoryboardAffiliate.js";
import { SUB_TYPES as FACECARD_SUB_TYPES } from "./data/faceCardOptions.js";
import { importLegacyHistory, useHistory } from "../../hooks/useHistory.js";
import { usePlanAccess } from "../../hooks/usePlanAccess.js";
import { date } from "../../lib/format.js";
import { useUiStore } from "../../stores/uiStore.js";
import ThemeToggle from "../../components/ThemeToggle.jsx";

// Dua halaman di sidebar studio: isi form dan pengaturan generate.
const PANEL_TABS = [
  { id: "form", label: "Isi form", icon: FileText, mark: Pencil, tone: "fill-indigo-400 text-indigo-700" },
  { id: "generate", label: "Generate AI", icon: Image, mark: Sparkles, tone: "fill-amber-400 text-amber-600" },
];

const PANEL_WIDTH_KEY = "dnm_panel_width_v1";

// Pembatas panel dan pratinjau: digeser, tombol panah, atau klik dua kali untuk
// kembali ke lebar bawaan. Panel yang diatur adalah elemen tepat sebelumnya.
function PanelResizer({ width, onResize }) {
  const grab = useRef(0);
  const resize = (handle, px) =>
    onResize(Math.round(Math.max(320, Math.min(px, handle.parentElement.clientWidth * 0.6))));
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Atur lebar panel"
      aria-valuenow={width ?? 420}
      tabIndex={0}
      title="Geser untuk mengatur lebar. Klik dua kali untuk mengembalikan."
      onPointerDown={(e) => {
        grab.current = e.clientX - e.currentTarget.previousElementSibling.offsetWidth;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) resize(e.currentTarget, e.clientX - grab.current);
      }}
      onKeyDown={(e) => {
        const step = { ArrowLeft: -20, ArrowRight: 20 }[e.key];
        if (!step) return;
        e.preventDefault();
        resize(e.currentTarget, e.currentTarget.previousElementSibling.offsetWidth + step);
      }}
      onDoubleClick={() => onResize(null)}
      className="group relative z-10 hidden lg:flex w-6 -mr-1 shrink-0 cursor-col-resize touch-none select-none items-center justify-center"
    >
      <span className="h-12 w-1.5 rounded-full bg-border group-hover:bg-text-dim group-active:bg-text-dim transition-colors" />
    </div>
  );
}

function modeReducer(state, action) {
  switch (action.type) {
    case "SET_FIELD":
      return { ...state, [action.field]: action.value };
    case "LOAD_DEMO":
      return { ...state, ...action.preset };
    case "RESET_TO":
      return { ...action.state };
    default:
      return state;
  }
}

const TITLES = {
  banner: {
    name: "Design Feeds",
    desc: "Ceritakan produkmu, nanti kami susun jadi desain feed yang siap dipakai.",
  },
  carousel: {
    name: "Carousel Feeds",
    desc: "Pilih jenis carousel dan jumlah slide. Alur cerita tiap slide kami susunkan.",
  },
  gridfeed: {
    name: "9 Feed Konsisten",
    desc: "Isi info produk sekali, dapat konsep 9 feed yang serasi untuk satu campaign.",
  },
  thumbnail: {
    name: "Youtube Thumbnail",
    desc: "Isi detail videomu, nanti kami bantu buat thumbnail yang menarik.",
  },
  typography: {
    name: "Ads Typography",
    desc: "Tentukan pesan utamanya, kami bantu susun iklan berbasis tipografi.",
  },
  copywriting: {
    name: "Copy Writing",
    desc: "Butuh teks untuk banner atau iklan? Isi detailnya di sini.",
  },
  facecard: {
    name: "Face Card Analysis",
    desc: "Buat analisis wajah bergaya editorial: fitur wajah, kacamata, gaya, warna, dan makeup.",
  },
  menufb: {
    name: "Menu F&B",
    desc: "Susun poster menu untuk restoran, kafe, atau toko kue. Mulai dari template juga bisa.",
  },
  logoaffiliate: {
    name: "Logo",
    desc: "Ceritakan brand-mu, kami bantu susun konsep dan arahan visual logonya.",
  },
  tryonaffiliate: {
    name: "Try-On Produk Affiliate",
    desc: "Siapkan foto produk, lalu buat konsep foto saat produknya dipakai.",
  },
  reviewaffiliate: {
    name: "Review Produk Affiliate",
    desc: "Buat banner review dari foto produkmu, tanpa mengubah bentuk produknya.",
  },
  storyboardaffiliate: {
    name: "Storyboard Affiliate",
    desc: "Susun video per adegan, lengkap dengan caption dan daftar pengambilan gambar.",
  },
};

const HAS_MOCKUP = {
  banner: true,
  carousel: true,
  gridfeed: false,
  thumbnail: true,
  typography: true,
  copywriting: false,
  facecard: false,
  menufb: false,
  logoaffiliate: false,
  tryonaffiliate: false,
  reviewaffiliate: true,
  storyboardaffiliate: false,
};

export default function StudioApp() {
  const navigate = useNavigate();
  const service = useMatch("/app/studio/:service")?.params.service;
  const atDashboard = useMatch("/app");
  const inStudio = !!service;
  const mode = service ?? (atDashboard ? "dashboard" : null);
  if (inStudio && !TITLES[service]) return <Navigate to="/app" replace />;
  return <Studio mode={mode} inStudio={inStudio} navigate={navigate} />;
}

function Studio({ mode, inStudio, navigate }) {
  // Sidebar punya dua perilaku. Dari lg ke atas ia kolom tetap yang bisa
  // dilipat jadi rail ikon. Di bawah lg ia laci yang menimpa konten, sebab
  // 250px dari layar 375px menyisakan ruang yang tidak terpakai.
  const [isDesktop, setIsDesktop] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(min-width: 1024px)").matches,
  );
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = (e) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Hanya pilihan desktop yang diingat; laci selalu mulai tertutup supaya
  // layar kecil langsung menampilkan isinya.
  const [railOpen, setRailOpen] = useState(() => {
    try {
      return localStorage.getItem("dnm_sidebar_v1") !== "closed";
    } catch {
      return true;
    }
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [panelTab, setPanelTab] = useState("form");
  // Lebar panel pilihan user; null berarti lebar bawaan.
  const [panelWidth, setPanelWidth] = useState(() => {
    try {
      return Number(localStorage.getItem(PANEL_WIDTH_KEY)) || null;
    } catch {
      return null;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(PANEL_WIDTH_KEY, panelWidth ?? "");
    } catch {
      /* penyimpanan diblokir: lebarnya hanya tidak diingat */
    }
  }, [panelWidth]);
  useEffect(() => {
    try {
      localStorage.setItem("dnm_sidebar_v1", railOpen ? "open" : "closed");
    } catch {
      // Penyimpanan browser diblokir; pilihan sidebar tidak diingat.
    }
  }, [railOpen]);

  const navOpen = isDesktop ? railOpen : drawerOpen;
  const toggleNav = () =>
    isDesktop ? setRailOpen((s) => !s) : setDrawerOpen((s) => !s);
  const [demoOpen, setDemoOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [copyModalOpen, setCopyModalOpen] = useState(false);
  const [resellerOpen, setResellerOpen] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(null);
  const [restoreSignal, setRestoreSignal] = useState(0);
  const [restoredMode, setRestoredMode] = useState(null);
  const { add } = useHistory();
  const { subscription, plan, accessOf } = usePlanAccess();
  const openUpgrade = useUiStore((s) => s.openUpgrade);
  const activeId = useUiStore((s) => s.activeGenerations[mode]);

  useEffect(() => {
    // Gagal impor tidak mengganggu studio: datanya tetap di browser dan
    // dicoba lagi saat studio dibuka berikutnya.
    importLegacyHistory().catch(() => {});
  }, []);

  const changeMode = (m) => {
    if (accessOf(m) === "locked") {
      openUpgrade(`${TITLES[m].name} tidak termasuk plan ${plan.name}.`);
      return;
    }
    setRestoredMode(null);
    navigate(`/app/studio/${m}`);
    // Di layar kecil laci menutupi konten, jadi ia ditutup begitu pengguna
    // memilih mode — kalau tidak, hasil pilihannya tidak kelihatan.
    setDrawerOpen(false);
  };

  const [banner, dispatchBanner] = useReducer(modeReducer, INITIAL_BANNER);
  const [carousel, dispatchCarousel] = useReducer(
    modeReducer,
    INITIAL_CAROUSEL,
  );
  const [gridfeed, dispatchGridfeed] = useReducer(
    modeReducer,
    INITIAL_GRIDFEED,
  );
  const [thumbnail, dispatchThumbnail] = useReducer(
    modeReducer,
    INITIAL_THUMBNAIL,
  );
  const [typography, dispatchTypography] = useReducer(
    modeReducer,
    INITIAL_TYPOGRAPHY,
  );
  const [copywriting, dispatchCopywriting] = useReducer(
    modeReducer,
    INITIAL_COPYWRITING,
  );
  const [facecard, dispatchFacecard] = useReducer(
    modeReducer,
    INITIAL_FACECARD,
  );
  const [menufb, dispatchMenufb] = useReducer(modeReducer, INITIAL_MENU_FB);
  const [logoAff, dispatchLogoAff] = useReducer(
    modeReducer,
    INITIAL_LOGO_AFFILIATE,
  );
  const [tryonAff, dispatchTryonAff] = useReducer(
    modeReducer,
    INITIAL_TRYON_AFFILIATE,
  );
  const [reviewAff, dispatchReviewAff] = useReducer(
    modeReducer,
    INITIAL_REVIEW_AFFILIATE,
  );
  const [storyboardAff, dispatchStoryboardAff] = useReducer(
    modeReducer,
    INITIAL_STORYBOARD_AFFILIATE,
  );

  const activeState =
    mode === "banner"
      ? banner
      : mode === "carousel"
        ? carousel
        : mode === "gridfeed"
          ? gridfeed
          : mode === "thumbnail"
            ? thumbnail
            : mode === "typography"
              ? typography
              : mode === "facecard"
                ? facecard
                : mode === "menufb"
                  ? menufb
                  : mode === "logoaffiliate"
                    ? logoAff
                    : mode === "tryonaffiliate"
                      ? tryonAff
                      : mode === "reviewaffiliate"
                        ? reviewAff
                        : mode === "storyboardaffiliate"
                          ? storyboardAff
                          : copywriting;
  const deferredState = useDeferredValue(activeState);

  const prompt = useMemo(() => {
    if (mode === "banner") return buildBanner(deferredState);
    if (mode === "carousel") return generateCarouselPrompts(deferredState);
    if (mode === "gridfeed") return buildGridFeed(deferredState);
    if (mode === "thumbnail") return buildThumbnail(deferredState);
    if (mode === "typography") return buildTypography(deferredState);
    if (mode === "copywriting") return buildCopywriting(deferredState);
    if (mode === "facecard") return buildFaceCard(deferredState);
    if (mode === "menufb") return buildMenuFB(deferredState);
    if (mode === "logoaffiliate") return buildLogoAffiliate(deferredState);
    if (mode === "tryonaffiliate") return buildTryOnAffiliate(deferredState);
    if (mode === "reviewaffiliate") return buildReviewAffiliate(deferredState);
    if (mode === "storyboardaffiliate")
      return buildStoryboardAffiliate(deferredState);
    return null;
  }, [mode, deferredState]);

  const promptLabel = (() => {
    if (mode === "banner")
      return activeState.brand || activeState.headline || "Banner Prompt";
    if (mode === "carousel") {
      if (activeState.templateType === "news") {
        const twoWords = (activeState.newsContent || "")
          .trim()
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .join(" ");
        return twoWords ? `📰 ${twoWords}` : "News Carousel";
      }
      return (
        activeState.productName ||
        activeState.brandName ||
        activeState.slide1Headline ||
        "Carousel Feeds"
      );
    }
    if (mode === "gridfeed")
      return (
        activeState.productName ||
        activeState.brandName ||
        activeState.headline ||
        "9 Feed Konsisten"
      );
    if (mode === "thumbnail")
      return activeState.title || activeState.channel || "Thumbnail Prompt";
    if (mode === "typography") return activeState.hook || "Typography Prompt";
    if (mode === "copywriting")
      return (activeState.summary || "Copy Writing").slice(0, 60);
    if (mode === "facecard") {
      const sub = FACECARD_SUB_TYPES.find(
        (t) => t.value === activeState.subType,
      );
      return sub ? sub.title : "Face Card Prompt";
    }
    if (mode === "menufb") return activeState.brand || "Menu F&B Prompt";
    if (mode === "logoaffiliate")
      return activeState.brand_name || "Logo Affiliate Prompt";
    if (mode === "tryonaffiliate")
      return activeState.product_name || "Try-On Affiliate Prompt";
    if (mode === "reviewaffiliate")
      return activeState.product_name || "Review Affiliate Prompt";
    if (mode === "storyboardaffiliate")
      return activeState.product_name || "Storyboard Affiliate Prompt";
    return "Prompt";
  })();

  const handleDemoPick = (cat) => {
    setLoadingDemo({ label: cat.label, icon: cat.icon });
    setTimeout(() => {
      dispatchBanner({ type: "LOAD_DEMO", preset: cat.presets.banner });
      dispatchThumbnail({ type: "LOAD_DEMO", preset: cat.presets.thumbnail });
      dispatchTypography({ type: "LOAD_DEMO", preset: cat.presets.typography });
      if (cat.presets.copywriting) {
        dispatchCopywriting({
          type: "LOAD_DEMO",
          preset: cat.presets.copywriting,
        });
      }
      const b = cat.presets.banner || {};
      dispatchGridfeed({
        type: "LOAD_DEMO",
        preset: {
          brandName: b.brand || "",
          productName: b.headline || b.brand || "",
          productDesc: b.description || "",
          headline: "",
          supportingText: b.tagline || b.description || "",
          mainBenefit:
            (Array.isArray(b.features) && b.features[0]) || b.tagline || "",
          ctaText: b.cta || "",
          targetAudience:
            (cat.presets.copywriting && cat.presets.copywriting.audience) || "",
          useCustomColor: !!b.primaryColor,
          colorPrimary: b.primaryColor || "#ec4899",
          colorSecondary: b.secondaryColor || "#ffffff",
        },
      });
      setLoadingDemo(null);
    }, 900);
  };

  const handleCarouselDemoPick = (demo) => {
    setLoadingDemo({ label: demo.label, icon: demo.icon });
    setTimeout(() => {
      dispatchCarousel({
        type: "RESET_TO",
        state: { ...INITIAL_CAROUSEL, ...demo.preset },
      });
      setLoadingDemo(null);
    }, 600);
  };

  const handleMenuFBDemoPick = (demo) => {
    setLoadingDemo({ label: demo.label, icon: demo.icon });
    setTimeout(() => {
      dispatchMenufb({
        type: "RESET_TO",
        state: { ...INITIAL_MENU_FB, ...demo.preset },
      });
      setLoadingDemo(null);
    }, 900);
  };

  const handleAffiliateDemoPick = (demo) => {
    setLoadingDemo({ label: demo.label, icon: "Sparkles" });
    setTimeout(() => {
      const initialMap = {
        logoaffiliate: INITIAL_LOGO_AFFILIATE,
        tryonaffiliate: INITIAL_TRYON_AFFILIATE,
        reviewaffiliate: INITIAL_REVIEW_AFFILIATE,
        storyboardaffiliate: INITIAL_STORYBOARD_AFFILIATE,
      };
      const dispatchMap = {
        logoaffiliate: dispatchLogoAff,
        tryonaffiliate: dispatchTryonAff,
        reviewaffiliate: dispatchReviewAff,
        storyboardaffiliate: dispatchStoryboardAff,
      };
      const dispatch = dispatchMap[mode];
      const initial = initialMap[mode];
      if (dispatch && initial) {
        const extra =
          mode === "logoaffiliate" ? { output_mode: logoAff.output_mode } : {};
        dispatch({
          type: "RESET_TO",
          state: { ...initial, ...demo.preset, ...extra },
        });
      }
      setLoadingDemo(null);
    }, 600);
  };

  const handleGenerate = () => {
    const TEXT_MODES = [
      "gridfeed",
      "thumbnail",
      "copywriting",
      "logoaffiliate",
      "tryonaffiliate",
      "reviewaffiliate",
      "storyboardaffiliate",
    ];
    const text =
      mode === "carousel"
        ? (Array.isArray(prompt) ? prompt : [])
            .map(
              (s) =>
                `=== ${s.slideTitle} | Layout: ${s.layout} ===\n${s.prompt}`,
            )
            .join("\n\n\n")
        : TEXT_MODES.includes(mode)
          ? prompt
          : mode === "typography" && prompt?.json
            ? JSON.stringify(prompt.json, null, 2)
            : JSON.stringify(prompt, null, 2);
    add({
      mode,
      label: promptLabel,
      primaryColor:
        activeState.primaryColor || activeState.colorPrimary || "#ef4444",
      prompt: text,
      snapshot: activeState,
    });
  };

  // Tombol utama di kepala kolom form (konsep Design Feeds). Selain menyimpan
  // ke history seperti tombol Generate di panel kanan, ia menaikkan
  // restoreSignal supaya panel itu ikut membuka hasilnya — tanpa ini tombolnya
  // akan terlihat tidak melakukan apa-apa.
  const handleBuild = () => {
    handleGenerate();
    setRestoredMode(mode);
    setRestoreSignal((s) => s + 1);
    setPanelTab("generate");
  };

  const handleRestore = (entry) => {
    if (!entry || !entry.snapshot) return;
    if (!TITLES[entry.mode]) return;
    setPanelTab("generate");
    const safe = (initial, snap) => ({ ...initial, ...(snap || {}) });

    if (entry.mode === "banner")
      dispatchBanner({
        type: "RESET_TO",
        state: safe(INITIAL_BANNER, entry.snapshot),
      });
    else if (entry.mode === "carousel")
      dispatchCarousel({
        type: "RESET_TO",
        state: safe(INITIAL_CAROUSEL, entry.snapshot),
      });
    else if (entry.mode === "gridfeed")
      dispatchGridfeed({
        type: "RESET_TO",
        state: safe(INITIAL_GRIDFEED, entry.snapshot),
      });
    else if (entry.mode === "thumbnail")
      dispatchThumbnail({
        type: "RESET_TO",
        state: safe(INITIAL_THUMBNAIL, entry.snapshot),
      });
    else if (entry.mode === "typography")
      dispatchTypography({
        type: "RESET_TO",
        state: safe(INITIAL_TYPOGRAPHY, entry.snapshot),
      });
    else if (entry.mode === "copywriting")
      dispatchCopywriting({
        type: "RESET_TO",
        state: safe(INITIAL_COPYWRITING, entry.snapshot),
      });
    else if (entry.mode === "facecard")
      dispatchFacecard({
        type: "RESET_TO",
        state: safe(INITIAL_FACECARD, entry.snapshot),
      });
    else if (entry.mode === "menufb")
      dispatchMenufb({
        type: "RESET_TO",
        state: safe(INITIAL_MENU_FB, entry.snapshot),
      });
    else if (entry.mode === "logoaffiliate")
      dispatchLogoAff({
        type: "RESET_TO",
        state: safe(INITIAL_LOGO_AFFILIATE, entry.snapshot),
      });
    else if (entry.mode === "tryonaffiliate")
      dispatchTryonAff({
        type: "RESET_TO",
        state: safe(INITIAL_TRYON_AFFILIATE, entry.snapshot),
      });
    else if (entry.mode === "reviewaffiliate")
      dispatchReviewAff({
        type: "RESET_TO",
        state: safe(INITIAL_REVIEW_AFFILIATE, entry.snapshot),
      });
    else if (entry.mode === "storyboardaffiliate")
      dispatchStoryboardAff({
        type: "RESET_TO",
        state: safe(INITIAL_STORYBOARD_AFFILIATE, entry.snapshot),
      });

    setRestoredMode(entry.mode);
    navigate(`/app/studio/${entry.mode}`);
    setRestoreSignal((s) => s + 1);
  };

  const t = TITLES[mode] || { name: CONFIG.brandName, desc: "" };
  const showMockup = HAS_MOCKUP[mode];
  const outputProps = {
    onGenerate: handleGenerate,
    onRestoreHistory: handleRestore,
    onCopied: () => setCopyModalOpen(true),
    restoreSignal,
    autoShow: restoredMode === mode,
  };
  const output =
    mode === "carousel" ? (
      <CarouselOutput slides={prompt} {...outputProps} />
    ) : (
      <PromptPanel mode={mode} promptText={prompt} {...outputProps} />
    );
  const access = inStudio ? accessOf(mode) : "open";

  return (
    <div className="app-ui h-[100dvh] flex flex-col overflow-hidden bg-bg transition-colors duration-300 font-sans">
      {/* 1. Header Global */}
      {/* Brand duduk di sini, baris paling atas, bukan di sidebar — supaya
          sejajar dengan aksi dan jadi satu-satunya tempat identitas muncul. */}
      <header className="h-16 px-5 border-b border-border bg-bg-panel/95 backdrop-blur-xl flex items-center justify-between gap-4 shrink-0 z-40">
        <div className="flex items-center gap-3 min-w-0">
          {/* Di desktop tombol ini tidak ada: gagang di tepi sidebar sudah
              mengambil perannya. Di layar kecil ia tetap satu-satunya cara
              memanggil laci, karena sidebarnya sedang di luar layar. */}
          {!isDesktop && (
            <button
              onClick={toggleNav}
              className="p-2 rounded text-text-mut hover:text-text hover:bg-bg-elev border border-transparent hover:border-border transition-all shrink-0"
              title={navOpen ? "Tutup sidebar" : "Buka sidebar"}
              aria-label={navOpen ? "Tutup sidebar" : "Buka sidebar"}
              aria-expanded={navOpen}
            >
              {navOpen ? (
                <PanelLeftClose className="w-5 h-5" />
              ) : (
                <PanelLeftOpen className="w-5 h-5" />
              )}
            </button>
          )}
          <div className="w-10 h-10 bg-bg-elev shadow-sm border border-border rounded-lg flex items-center justify-center p-1 shrink-0">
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
          {/* Di bawah sm ruangnya habis dipakai tombol aksi, jadi nama brand
              disembunyikan dan logonya saja yang mewakili. */}
          <span className="hidden sm:inline font-extrabold text-[15px] text-text tracking-tight truncate font-headline">
            {CONFIG.brandName || "Studio"}
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <NotificationBell />
          <ThemeToggle />

          <button
            onClick={() => setTutorialOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-text-mut hover:text-text bg-bg-elev hover:bg-border border border-border rounded transition-all"
            title="Video tutorial"
          >
            <PlayCircle className="w-4 h-4" />
            <span className="hidden sm:inline">Tutorial</span>
          </button>
          <button
            onClick={() => setDemoOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-text-mut hover:text-text bg-bg-elev hover:bg-border border border-border rounded transition-all"
            title="Isi form dengan contoh"
          >
            <Sparkles className="w-4 h-4" />
            <span className="hidden sm:inline">Isi contoh</span>
          </button>
        </div>
      </header>

      {/* Layout wrapper */}
      <div className="flex-1 flex min-h-0 relative">
        {/* Latar gelap di belakang laci: menutup laci kalau disentuh, dan
            memperjelas bahwa konten di belakangnya sedang tidak aktif. */}
        {!isDesktop && drawerOpen && (
          <div
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-x-0 bottom-0 top-16 bg-black/50 z-40"
            aria-hidden="true"
          />
        )}

        {/* Sidebar */}
        <div
          className={
            isDesktop
              ? "shrink-0 z-30 relative"
              : `fixed top-16 bottom-0 left-0 z-50 transition-transform duration-300 ${
                  drawerOpen ? "translate-x-0" : "-translate-x-full"
                }`
          }
        >
          {/* Gagang lipat menempel di garis batas sidebar, bukan di navbar:
              aksinya tentang kolom ini, jadi tombolnya duduk di kolom ini.
              Hanya di desktop — saat laci tertutup di layar kecil, tepi ini
              tidak ada di layar sehingga gagangnya mustahil diraih. */}
          {isDesktop && (
            <button
              onClick={() => setRailOpen((s) => !s)}
              className="absolute top-1/2 -translate-y-1/2 -right-3 z-50 w-6 h-14 rounded-full bg-bg-panel border border-border shadow-md flex items-center justify-center text-text-mut hover:text-text hover:border-[var(--border-strong)] hover:shadow-lg transition-all"
              title={railOpen ? "Tutup sidebar" : "Buka sidebar"}
              aria-label={railOpen ? "Tutup sidebar" : "Buka sidebar"}
              aria-expanded={railOpen}
            >
              {railOpen ? (
                <ChevronLeft className="w-4 h-4" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
            </button>
          )}
          <Sidebar
            drawer={!isDesktop}
            collapsed={isDesktop ? !railOpen : false}
            mode={mode}
            onChangeMode={changeMode}
            onOpenDemo={() => setDemoOpen(true)}
            onNavigate={() => setDrawerOpen(false)}
            onOpenReseller={() => setResellerOpen(true)}
          />
        </div>

        {/* Konten utama */}
        <div className="flex-1 flex flex-col min-w-0 relative bg-bg-panel z-10">
          {subscription?.status === "grace" && (
            <p role="status" className="shrink-0 border-b border-amber-300 bg-amber-100 px-5 py-2.5 text-[13px] text-amber-900">
              Masa aktif plan {plan.name} sudah habis. Perpanjang sebelum {date(subscription.grace_until)} supaya tidak kembali ke plan Free.{" "}
              <Link to={`/app/billing/checkout/${plan.slug}`} className="font-bold underline">Perpanjang</Link>
            </p>
          )}
          {!inStudio ? (
            /* Dashboard: pintu masuk studio. Tidak ada kolom preview maupun
               panel prompt di sini, karena belum ada yang di-generate. */
            <main className="flex-1 min-w-0 overflow-y-auto p-5 lg:p-8 xl:p-10 bg-bg transition-colors duration-300 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none']">
              {mode === "dashboard" ? (
                <Dashboard onPick={changeMode} onRestore={handleRestore} />
              ) : (
                <Suspense fallback={<Loading />}>
                  <Outlet context={{ onRestore: handleRestore }} />
                </Suspense>
              )}
            </main>
          ) : access !== "open" ? (
            <main className="flex-1 min-w-0 overflow-y-auto p-5 lg:p-8 xl:p-10 bg-bg">
              <EmptyState title={access === "locked" ? `${t.name} terkunci` : `${t.name} sedang tidak tersedia`}>
                {access === "locked" ? (
                  <Link to="/pricing" className="btn-primary !inline-flex">Lihat plan</Link>
                ) : (
                  "Layanan ini sedang dinonaktifkan. Coba layanan lain dulu."
                )}
              </EmptyState>
            </main>
          ) : (
          <div className="flex-1 flex min-h-0 bg-bg">
            {/* Di desktop: sidebar mengambang dengan dua tab. Di HP: satu halaman. */}
            <main style={isDesktop && panelWidth ? { width: panelWidth } : undefined} className="studio-panel flex-1 min-w-0 lg:min-w-[320px] lg:max-w-[60%] overflow-y-auto p-5 lg:pb-0 lg:flex-none lg:flex lg:flex-col lg:w-[360px] xl:w-[420px] lg:my-5 lg:ml-7 lg:rounded-xl lg:border lg:border-border lg:bg-bg-panel transition-colors duration-300 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none']">
              <div className="hidden lg:grid grid-cols-2 gap-1 mb-4 shrink-0 rounded-xl bg-bg-deep p-1">
                {PANEL_TABS.map(({ id, label, icon: Icon, mark: Mark, tone }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={panelTab === id}
                    onClick={() => setPanelTab(id)}
                    className={`flex items-center justify-center gap-3 rounded-lg py-2 text-[13px] font-semibold transition-colors ${
                      panelTab === id ? "bg-bg-panel border border-border text-text" : "border border-transparent text-text-mut hover:text-text"
                    }`}
                  >
                    <span className="relative">
                      <Icon className="w-5 h-5" strokeWidth={1.75} />
                      <Mark className={`absolute -bottom-1 -right-1.5 w-3.5 h-3.5 ${tone}`} strokeWidth={1.5} />
                    </span>
                    {label}
                  </button>
                ))}
              </div>
              {isDesktop && (
                <div className={panelTab === "generate" ? "flex flex-1 flex-col gap-5" : "hidden"}>
                  <GeneratePanel sidebar service={mode} input={activeState} />
                  <div className="h-[400px] shrink-0">{output}</div>
                </div>
              )}

              <div className={panelTab === "form" ? "lg:flex lg:flex-1 lg:flex-col" : "lg:hidden"}>
              <div className="mb-6 lg:mb-4 border-b lg:border-0 border-border pb-5 lg:pb-0 flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <h1 className="text-3xl lg:text-xl font-bold text-text tracking-tight font-headline">
                    {t.name}
                  </h1>
                  <p className="text-sm lg:text-[13px] text-text-mut mt-2 lg:mt-1 leading-relaxed max-w-prose">
                    {t.desc}
                  </p>
                </div>
                <button
                  onClick={handleBuild}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-accent text-accent-on hover:bg-accent-h shadow-sm hover:shadow-md transition-all text-sm font-semibold whitespace-nowrap shrink-0 lg:hidden"
                >
                  <Zap className="w-4 h-4" />
                  Buat {t.name}
                </button>
              </div>

              <div className="space-y-6 lg:mb-5">
                {mode === "banner" && (
                  <BannerMode state={banner} dispatch={dispatchBanner} />
                )}
                {mode === "carousel" && (
                  <CarouselMode state={carousel} dispatch={dispatchCarousel} />
                )}
                {mode === "gridfeed" && (
                  <GridFeedMode state={gridfeed} dispatch={dispatchGridfeed} />
                )}
                {mode === "thumbnail" && (
                  <ThumbnailMode
                    state={thumbnail}
                    dispatch={dispatchThumbnail}
                  />
                )}
                {mode === "typography" && (
                  <TypographyMode
                    state={typography}
                    dispatch={dispatchTypography}
                  />
                )}
                {mode === "copywriting" && (
                  <CopywritingMode
                    state={copywriting}
                    dispatch={dispatchCopywriting}
                  />
                )}
                {mode === "facecard" && (
                  <FaceCardMode state={facecard} dispatch={dispatchFacecard} />
                )}
                {mode === "menufb" && (
                  <MenuFBMode state={menufb} dispatch={dispatchMenufb} />
                )}
                {mode === "logoaffiliate" && (
                  <LogoAffiliateMode
                    state={logoAff}
                    dispatch={dispatchLogoAff}
                  />
                )}
                {mode === "tryonaffiliate" && (
                  <TryOnAffiliateMode
                    state={tryonAff}
                    dispatch={dispatchTryonAff}
                  />
                )}
                {mode === "reviewaffiliate" && (
                  <ReviewAffiliateMode
                    state={reviewAff}
                    dispatch={dispatchReviewAff}
                  />
                )}
                {mode === "storyboardaffiliate" && (
                  <StoryboardAffiliateMode
                    state={storyboardAff}
                    dispatch={dispatchStoryboardAff}
                  />
                )}
              </div>

              <div className="hidden lg:block sticky -bottom-px z-10 -mx-5 mt-auto border-t border-border bg-bg-panel px-5 py-3">
                <button type="button" onClick={handleBuild} className="btn-primary w-full">
                  <Zap className="w-4 h-4" /> Buat {t.name}
                </button>
              </div>
              </div>

              {/* Tampilan mobile */}
              <div className="lg:hidden mt-8 space-y-6">
                {showMockup && !isDesktop && (
                  <MockupPreview mode={mode} state={activeState} />
                )}
                {!isDesktop && <GeneratePanel service={mode} input={activeState} />}
                <div className="h-[75vh] min-h-[500px] bg-bg-deep rounded-xl border border-border overflow-hidden flex flex-col [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none']">
                  {output}
                </div>
              </div>
            </main>

            <PanelResizer width={panelWidth} onResize={setPanelWidth} />

            {/* Kolom preview */}
            <aside className="hidden lg:flex flex-1 min-w-0 flex-col overflow-y-auto border-l border-border bg-bg-panel transition-colors duration-300 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none']">
              {isDesktop && activeId && (
                <div className="p-6 border-b border-border shrink-0 space-y-4">
                  <h2 className="text-sm font-semibold text-text">Hasil generate</h2>
                  <GenerationResult id={activeId} service={mode} large />
                </div>
              )}
              {showMockup && !activeId && <MockupPreview large mode={mode} state={activeState} />}
              {showMockup && activeId && (
                <div className="p-6 shrink-0">
                  <MockupPreview mode={mode} state={activeState} />
                </div>
              )}
              {!showMockup && !activeId && (
                <div className="p-6 my-auto"><EmptyState title="Belum ada hasil">Hasil generate akan tampil di sini.</EmptyState></div>
              )}
            </aside>
          </div>
          )}

          {/* Footer statusbar */}
          {inStudio && access === "open" && (
            <div className="hidden lg:block shrink-0 border-t border-border bg-bg-panel">
              <StatusBar mode={mode} />
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {mode === "carousel" ? (
        <CarouselDemoModal
          open={demoOpen}
          onClose={() => setDemoOpen(false)}
          onPick={handleCarouselDemoPick}
        />
      ) : mode === "menufb" ? (
        <MenuFBDemoModal
          open={demoOpen}
          onClose={() => setDemoOpen(false)}
          onPick={handleMenuFBDemoPick}
        />
      ) : [
          "logoaffiliate",
          "tryonaffiliate",
          "reviewaffiliate",
          "storyboardaffiliate",
        ].includes(mode) ? (
        <AffiliateDemoModal
          open={demoOpen}
          onClose={() => setDemoOpen(false)}
          mode={mode}
          onPick={handleAffiliateDemoPick}
        />
      ) : (
        <DemoCategoryModal
          open={demoOpen}
          onClose={() => setDemoOpen(false)}
          onPick={handleDemoPick}
        />
      )}
      <TutorialModal
        open={tutorialOpen}
        onClose={() => setTutorialOpen(false)}
      />
      <CopySuccessModal
        open={copyModalOpen}
        onClose={() => setCopyModalOpen(false)}
        kind={
          mode === "carousel"
            ? "carousel"
            : mode === "copywriting"
              ? "copy"
              : "image"
        }
      />
      <UpgradeModal />
      <ResellerModal
        open={resellerOpen}
        onClose={() => setResellerOpen(false)}
      />

      {loadingDemo && <DemoLoadingOverlay item={loadingDemo} />}
    </div>
  );
}

function DemoLoadingOverlay({ item }) {
  const Icon = getDemoIcon(item.icon);
  return (
    <div className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm flex items-center justify-center px-6 animate-in fade-in duration-300">
      <div className="bg-bg-panel px-8 py-8 max-w-sm w-full text-center shadow-2xl rounded-xl border border-border">
        <div className="relative w-20 h-20 mx-auto mb-6">
          <div className="absolute inset-0 rounded-full border-4 border-border" />
          <div className="absolute inset-0 rounded-full border-4 border-[var(--accent-text)] border-t-transparent border-r-transparent animate-spin" />
          <div className="absolute inset-2.5 rounded-full bg-accent-sm flex items-center justify-center">
            <Icon className="w-7 h-7 text-accent" />
          </div>
        </div>
        <div className="text-base font-bold text-text font-headline">
          Menyiapkan template...
        </div>
        <div className="text-sm text-text-mut mt-1 font-medium">
          {item.label}
        </div>

        <div className="mt-6 space-y-2 text-left bg-bg-deep p-4 rounded-md border border-border">
          <StepLine delay={0} label="Loading category preset" />
          <StepLine delay={250} label="Inject ke 4 mode (Banner/Ads)" />
          <StepLine delay={500} label="Compose color palette" />
          <StepLine delay={700} label="Ready (Face Card mandiri)" final />
        </div>
      </div>
    </div>
  );
}

function StepLine({ delay, label, final }) {
  return (
    <div
      className="text-xs mono tracking-wide flex items-center gap-2.5 opacity-0"
      style={{ animation: `fade-in 0.4s ${delay}ms forwards` }}
    >
      <span className={final ? "text-success font-bold" : "text-text-dim"}>
        {final ? "✓" : "›"}
      </span>
      <span className={final ? "text-text font-medium" : "text-text-mut"}>
        {label}
      </span>
    </div>
  );
}

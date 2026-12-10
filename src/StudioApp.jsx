import { useState, useReducer, useMemo, useDeferredValue } from "react";
import { PlayCircle } from "lucide-react";
import { CONFIG, brandParts } from "./config.js";
import { getDemoIcon } from "./components/demoIcons.js";
import Sidebar from "./components/Sidebar.jsx";
import StatusBar from "./components/StatusBar.jsx";
import MockupPreview from "./components/MockupPreview.jsx";
import PromptPanel from "./components/PromptPanel.jsx";
import DemoCategoryModal from "./components/DemoCategoryModal.jsx";
import CarouselDemoModal from "./components/CarouselDemoModal.jsx";
import MenuFBDemoModal from "./components/MenuFBDemoModal.jsx";
import AffiliateDemoModal from "./components/AffiliateDemoModal.jsx";
import TutorialModal from "./components/TutorialModal.jsx";
import CopySuccessModal from "./components/CopySuccessModal.jsx";
import AffiliateProgramModal from "./components/AffiliateProgramModal.jsx";
import ResellerModal from "./components/ResellerModal.jsx";
import SettingsModal from "./components/SettingsModal.jsx";
import LoginPage from "./components/LoginPage.jsx";
import { useAuth } from "./context/AuthContext.jsx";
import BannerMode from "./modes/BannerMode.jsx";
import CarouselMode from "./modes/CarouselMode.jsx";
import CarouselOutput from "./components/CarouselOutput.jsx";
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
import { useHistory } from "./context/HistoryContext.jsx";
import ThemeToggle from "./components/ThemeToggle.jsx";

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
    desc: "Isi detail produk untuk menghasilkan desain feed profesional siap pakai.",
  },
  carousel: {
    name: "Carousel Feeds",
    desc: "Pilih tipe template carousel & jumlah slide — sistem menyusun story flow, objektif tiap slide, dan variasi layout jadi satu rangkaian konten.",
  },
  gridfeed: {
    name: "9 Feed Konsisten",
    desc: "Isi info produk → sistem susun konsep 9 feed konsisten satu campaign, tiap feed beda peran (hero, fitur, harga, testimoni, CTA, dll). Ikuti video tutorial untuk hasilkan visualnya.",
  },
  thumbnail: {
    name: "Youtube Thumbnail",
    desc: "Isi detail video untuk menghasilkan thumbnail YouTube profesional siap pakai.",
  },
  typography: {
    name: "Ads Typography",
    desc: "Arahkan AI Creative Director untuk Typography Ads premium.",
  },
  copywriting: {
    name: "Copy Writing",
    desc: "AI Creative Copy Engine untuk kebutuhan banner & iklan.",
  },
  facecard: {
    name: "Face Card Analysis",
    desc: "Buat analisa wajah editorial: face features, spectacles, style, color, dan makeup. Ikuti video tutorial untuk memakai hasilnya.",
  },
  menufb: {
    name: "Menu F&B",
    desc: "Buat menu poster F&B dinamis — patisserie, restaurant, healthy food, dessert. Wireframe live update sesuai input.",
  },
  logoaffiliate: {
    name: "Logo",
    desc: "Buat identitas logo brand affiliate-ready: konsep brand + arahan visual lengkap. Ikuti video tutorial untuk hasilkan logonya.",
  },
  tryonaffiliate: {
    name: "Try-On Produk Affiliate",
    desc: "Buat konsep try-on / wear-test produk. Pakai foto produk + ikuti video tutorial untuk hasilkan visual konversi tinggi.",
  },
  reviewaffiliate: {
    name: "Review Produk Affiliate",
    desc: "Buat konsep BANNER review produk high-converting. Pakai foto produk — produk dijaga sama persis.",
  },
  storyboardaffiliate: {
    name: "Storyboard Affiliate",
    desc: "Buat konsep storyboard video: scene-by-scene + caption + shot list otomatis. Pakai foto produk + ikuti video tutorial.",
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
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <LoginPage />;
  return <AuthedApp />;
}

function AuthedApp() {
  const [mode, setMode] = useState("banner");
  const [demoOpen, setDemoOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [copyModalOpen, setCopyModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [affiliateProgramOpen, setAffiliateProgramOpen] = useState(false);
  const [resellerOpen, setResellerOpen] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(null);
  const [restoreSignal, setRestoreSignal] = useState(0);
  const [restoredMode, setRestoredMode] = useState(null);
  const { add } = useHistory();

  const changeMode = (m) => {
    setRestoredMode(null);
    setMode(m);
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

  const handleRestore = (entry) => {
    if (!entry || !entry.snapshot) return;
    if (!TITLES[entry.mode]) return;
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
    setMode(entry.mode);
    setRestoreSignal((s) => s + 1);
  };

  const t = TITLES[mode] || { name: CONFIG.brandName, desc: "" };
  const showMockup = HAS_MOCKUP[mode];

  return (
    <div className="h-[100dvh] flex flex-col overflow-hidden bg-white dark:bg-[var(--bg)] transition-colors duration-300 font-sans">
      {/* 1. Header Global */}
      <header className="h-16 px-5 border-b border-slate-200/80 dark:border-[var(--border)] bg-white/95 dark:bg-[var(--bg-panel)] backdrop-blur-xl flex items-center justify-between shrink-0 z-40">
        <div className="leading-tight min-w-0 flex flex-col justify-center">
          <div className="text-base font-bold text-slate-900 dark:text-[var(--text)] flex items-center gap-2">
            {brandParts().lead && <span>{brandParts().lead} </span>}
            <span className="text-[var(--accent)]">{brandParts().accent}</span>
            <span className="inline-flex text-[9px] uppercase tracking-widest px-2 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent)] font-bold shadow-sm">
              LIVE
            </span>
          </div>
          <div className="text-[10px] text-slate-500 dark:text-[var(--text-dim)] font-mono uppercase tracking-widest mt-0.5">
            {CONFIG.tagline}
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <ThemeToggle />

          <button
            onClick={() => setTutorialOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 dark:text-[var(--text-mut)] hover:text-slate-900 dark:hover:text-[var(--text)] bg-slate-50 dark:bg-[var(--bg-elev)] hover:bg-slate-100 dark:hover:bg-[var(--border)] rounded-lg transition-all"
            title="Video tutorial"
          >
            <PlayCircle className="w-4 h-4" />
            <span className="hidden sm:inline">Tutorial</span>
          </button>
          <button
            onClick={() => setDemoOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[var(--accent)] hover:bg-[var(--accent-hover)] rounded-lg shadow-sm hover:shadow-md transition-all"
          >
            <span className="hidden sm:inline">✨ Randomize</span>
            <span className="sm:hidden">✨</span> Demo
          </button>
        </div>
      </header>

      {/* Layout wrapper */}
      <div className="flex-1 flex min-h-0 relative">
        {/* Sidebar */}
        <div className="shrink-0 z-30">
          <Sidebar
            mode={mode}
            onChangeMode={changeMode}
            onOpenDemo={() => setDemoOpen(true)}
            onOpenTutorial={() => setTutorialOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenAffiliateProgram={() => setAffiliateProgramOpen(true)}
            onOpenReseller={() => setResellerOpen(true)}
          />
        </div>

        {/* Konten utama */}
        <div className="flex-1 flex flex-col min-w-0 relative bg-white dark:bg-[var(--bg-panel)] z-10">
          <div className="flex-1 flex flex-col lg:flex-row min-h-0">
            {/* Kolom form */}
            <main className="flex-1 min-w-0 overflow-y-auto p-5 lg:p-8 xl:p-10 bg-slate-50 dark:bg-[var(--bg-panel)] transition-colors duration-300 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none']">
              <div className="mb-6 border-b border-slate-100 dark:border-[var(--border)] pb-5">
                <h1 className="text-3xl font-extrabold text-slate-900 dark:text-[var(--text)] tracking-tight">
                  {t.name}
                </h1>
                <p className="text-sm text-slate-500 dark:text-[var(--text-mut)] mt-2 leading-relaxed">
                  {t.desc}
                </p>
              </div>

              <div className="space-y-6">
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

              {/* Tampilan mobile */}
              <div className="lg:hidden mt-8 space-y-6">
                {showMockup && (
                  <MockupPreview mode={mode} state={activeState} />
                )}
                <div className="h-[75vh] min-h-[500px] bg-slate-50 dark:bg-[var(--bg-deep)] rounded-xl border border-slate-200 dark:border-[var(--border)] overflow-hidden flex flex-col [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none']">
                  {mode === "carousel" ? (
                    <CarouselOutput
                      slides={prompt}
                      onGenerate={handleGenerate}
                      onRestoreHistory={handleRestore}
                      onCopied={() => setCopyModalOpen(true)}
                      restoreSignal={restoreSignal}
                      autoShow={restoredMode === "carousel"}
                    />
                  ) : (
                    <PromptPanel
                      mode={mode}
                      promptText={prompt}
                      onGenerate={handleGenerate}
                      onRestoreHistory={handleRestore}
                      onCopied={() => setCopyModalOpen(true)}
                      restoreSignal={restoreSignal}
                      autoShow={restoredMode === mode}
                    />
                  )}
                </div>
              </div>
            </main>

            {/* Kolom preview */}
            <aside className="hidden lg:flex flex-col w-[480px] xl:w-[560px] 2xl:w-[600px] border-l border-slate-100 dark:border-[var(--border)] bg-slate-50/50 dark:bg-[var(--bg-deep)] overflow-y-auto transition-colors duration-300 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none']">
              {showMockup && (
                <div className="p-6 border-b border-slate-200/80 dark:border-[var(--border)] shrink-0 bg-white dark:bg-[var(--bg-panel)]">
                  <MockupPreview mode={mode} state={activeState} />
                </div>
              )}
              <div className="flex-1 min-h-[340px] p-6 flex flex-col">
                <div className="flex-1 bg-white dark:bg-[var(--bg-panel)] rounded-xl border border-slate-200/80 dark:border-[var(--border)] shadow-sm overflow-hidden flex flex-col">
                  {mode === "carousel" ? (
                    <CarouselOutput
                      slides={prompt}
                      onGenerate={handleGenerate}
                      onRestoreHistory={handleRestore}
                      onCopied={() => setCopyModalOpen(true)}
                      restoreSignal={restoreSignal}
                      autoShow={restoredMode === "carousel"}
                    />
                  ) : (
                    <PromptPanel
                      mode={mode}
                      promptText={prompt}
                      onGenerate={handleGenerate}
                      onRestoreHistory={handleRestore}
                      onCopied={() => setCopyModalOpen(true)}
                      restoreSignal={restoreSignal}
                      autoShow={restoredMode === mode}
                    />
                  )}
                </div>
              </div>
            </aside>
          </div>

          {/* Footer statusbar */}
          <div className="hidden lg:block shrink-0 border-t border-slate-100 dark:border-[var(--border)] bg-white dark:bg-[var(--bg-panel)]">
            <StatusBar mode={mode} />
          </div>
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
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
      <AffiliateProgramModal
        open={affiliateProgramOpen}
        onClose={() => setAffiliateProgramOpen(false)}
      />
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
    <div className="fixed inset-0 z-[60] bg-slate-900/40 dark:bg-black/60 backdrop-blur-sm flex items-center justify-center px-6 animate-in fade-in duration-300">
      <div className="bg-white dark:bg-slate-900 px-8 py-8 max-w-sm w-full text-center shadow-2xl rounded-3xl border border-slate-100 dark:border-slate-800">
        <div className="relative w-20 h-20 mx-auto mb-6">
          <div className="absolute inset-0 rounded-full border-4 border-slate-100 dark:border-slate-800" />
          <div className="absolute inset-0 rounded-full border-4 border-[var(--accent)] border-t-transparent border-r-transparent animate-spin" />
          <div className="absolute inset-2.5 rounded-full bg-[var(--accent-soft)] flex items-center justify-center">
            <Icon className="w-7 h-7 text-[var(--accent)]" />
          </div>
        </div>
        <div className="text-base font-bold text-slate-900 dark:text-white">
          Menyiapkan template...
        </div>
        <div className="text-sm text-slate-500 dark:text-slate-400 mt-1 font-medium">
          {item.label}
        </div>

        <div className="mt-6 space-y-2 text-left bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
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
      className="text-xs font-mono tracking-wide flex items-center gap-2.5 opacity-0"
      style={{ animation: `fade-in 0.4s ${delay}ms forwards` }}
    >
      <span
        className={
          final
            ? "text-[var(--accent)] font-bold"
            : "text-slate-400 dark:text-slate-600"
        }
      >
        {final ? "✓" : "›"}
      </span>
      <span
        className={
          final
            ? "text-slate-900 dark:text-white font-medium"
            : "text-slate-500 dark:text-slate-400"
        }
      >
        {label}
      </span>
    </div>
  );
}

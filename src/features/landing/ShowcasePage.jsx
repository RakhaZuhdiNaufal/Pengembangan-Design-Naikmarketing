import { Suspense } from "react";
import lazyWithRetry from "../../lazyWithRetry.js";

import LandingNav from "./sections/LandingNav.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import useRevealOnScroll from "./useRevealOnScroll.js";
import { CONFIG } from "../../config.js";

const DesignMarquee = lazyWithRetry(
  () => import("./sections/DesignMarquee.jsx"),
  "dm",
);
const ModeShowcase = lazyWithRetry(
  () => import("./sections/ModeShowcase.jsx"),
  "ms",
);
const GridFeedShowcase = lazyWithRetry(
  () => import("./sections/GridFeedShowcase.jsx"),
  "gf",
);
const CarouselShowcase = lazyWithRetry(
  () => import("./sections/CarouselShowcase.jsx"),
  "cs",
);
const AffiliateShowcase = lazyWithRetry(
  () => import("./sections/AffiliateShowcase.jsx"),
  "as",
);
const FaceCardShowcase = lazyWithRetry(
  () => import("./sections/FaceCardShowcase.jsx"),
  "fc",
);
const MenuFBShowcase = lazyWithRetry(
  () => import("./sections/MenuFBShowcase.jsx"),
  "mf",
);
const BottomShowcase = lazyWithRetry(
  () => import("./sections/BottomShowcase.jsx"),
  "bs",
);
const FinalCta = lazyWithRetry(() => import("./sections/FinalCta.jsx"), "fcta");
const LandingFooter = lazyWithRetry(
  () => import("./sections/LandingFooter.jsx"),
  "ft",
);

function SectionPlaceholder() {
  return <div style={{ minHeight: "200px" }} />;
}

function SafeSection({ children }) {
  return (
    <ErrorBoundary fallback={<SectionPlaceholder />}>
      <Suspense fallback={<SectionPlaceholder />}>{children}</Suspense>
    </ErrorBoundary>
  );
}

export default function ShowcasePage() {
  useRevealOnScroll();

  return (
    <div className="relative min-h-screen bg-[var(--bg)] text-[var(--text)] overflow-x-clip transition-colors duration-300">
      <LandingNav />
      <main>
        <section id="top" className="pt-32 pb-4 sm:pt-40">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <h1 className="h-section reveal">
              Semua yang bisa dibuat{" "}
              <span className="text-grad-red">{CONFIG.brandName}</span>
            </h1>
            <p className="reveal reveal-d2 mt-4 text-text-mut leading-relaxed max-w-xl text-balance">
              Setiap visual di halaman ini lahir dari satu brief singkat. Tidak
              ada desainer, tidak ada editing manual.
            </p>
          </div>
        </section>

        <SafeSection>
          <DesignMarquee />
        </SafeSection>
        <SafeSection>
          <ModeShowcase />
        </SafeSection>
        <SafeSection>
          <GridFeedShowcase />
        </SafeSection>
        <SafeSection>
          <CarouselShowcase />
        </SafeSection>
        <SafeSection>
          <AffiliateShowcase />
        </SafeSection>
        <SafeSection>
          <FaceCardShowcase />
        </SafeSection>
        <SafeSection>
          <MenuFBShowcase />
        </SafeSection>
        <SafeSection>
          <BottomShowcase />
        </SafeSection>
        <SafeSection>
          <FinalCta />
        </SafeSection>
      </main>

      <ErrorBoundary fallback={null}>
        <Suspense fallback={null}>
          <LandingFooter />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}

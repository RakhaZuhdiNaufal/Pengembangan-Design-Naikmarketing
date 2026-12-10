import { useEffect, Suspense } from "react";
import lazyWithRetry from "../lazyWithRetry.js";

import LandingNav from "./sections/LandingNav.jsx";
import Hero from "./sections/Hero.jsx";
import TopShowcase from "./sections/TopShowcase.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";

const MarqueeLogos = lazyWithRetry(
  () => import("./sections/MarqueeLogos.jsx"),
  "mq",
);
const ProblemBlock = lazyWithRetry(
  () => import("./sections/ProblemBlock.jsx"),
  "pb",
);
const SolutionIntro = lazyWithRetry(
  () => import("./sections/SolutionIntro.jsx"),
  "si",
);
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
const FaceCardShowcase = lazyWithRetry(
  () => import("./sections/FaceCardShowcase.jsx"),
  "fc",
);
const MenuFBShowcase = lazyWithRetry(
  () => import("./sections/MenuFBShowcase.jsx"),
  "mf",
);
const AffiliateShowcase = lazyWithRetry(
  () => import("./sections/AffiliateShowcase.jsx"),
  "as",
);
const HowItWorks = lazyWithRetry(
  () => import("./sections/HowItWorks.jsx"),
  "hw",
);
const WhyDifferent = lazyWithRetry(
  () => import("./sections/WhyDifferent.jsx"),
  "wd",
);
const AudienceCards = lazyWithRetry(
  () => import("./sections/AudienceCards.jsx"),
  "ac",
);
const Comparison = lazyWithRetry(
  () => import("./sections/Comparison.jsx"),
  "cp",
);
const Testimonials = lazyWithRetry(
  () => import("./sections/Testimonials.jsx"),
  "ts",
);
const BottomShowcase = lazyWithRetry(
  () => import("./sections/BottomShowcase.jsx"),
  "bs",
);
const Faq = lazyWithRetry(() => import("./sections/Faq.jsx"), "fq");
const Pricing = lazyWithRetry(() => import("./sections/Pricing.jsx"), "pr");
const FinalCta = lazyWithRetry(() => import("./sections/FinalCta.jsx"), "fcta");
const LandingFooter = lazyWithRetry(
  () => import("./sections/LandingFooter.jsx"),
  "ft",
);
const MayarNotification = lazyWithRetry(
  () => import("./components/MayarNotification.jsx"),
  "mn",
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

export default function LandingPage() {
  useEffect(() => {
    const root = document.documentElement;
    root.style.scrollBehavior = "smooth";

    return () => {
      root.style.scrollBehavior = "";
    };
  }, []);

  return (
    <div className="relative min-h-screen bg-[var(--bg)] text-[var(--text)] overflow-x-clip transition-colors duration-300">
      <LandingNav />
      <main>
        <Hero />
        <TopShowcase />

        <SafeSection>
          <MarqueeLogos />
        </SafeSection>
        <SafeSection>
          <ProblemBlock />
        </SafeSection>
        <SafeSection>
          <SolutionIntro />
        </SafeSection>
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
          <HowItWorks />
        </SafeSection>
        <SafeSection>
          <WhyDifferent />
        </SafeSection>
        <SafeSection>
          <AudienceCards />
        </SafeSection>
        <SafeSection>
          <Comparison />
        </SafeSection>
        <SafeSection>
          <Testimonials />
        </SafeSection>
        <SafeSection>
          <BottomShowcase />
        </SafeSection>
        <SafeSection>
          <Pricing />
        </SafeSection>
        <SafeSection>
          <Faq />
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

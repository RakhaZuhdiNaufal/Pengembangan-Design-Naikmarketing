import { Suspense } from "react";
import lazyWithRetry from "../lazyWithRetry.js";

import LandingNav from "./sections/LandingNav.jsx";
import Hero from "./sections/Hero.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import useRevealOnScroll from "./useRevealOnScroll.js";

const ProblemBlock = lazyWithRetry(
  () => import("./sections/ProblemBlock.jsx"),
  "pb",
);
const SolutionIntro = lazyWithRetry(
  () => import("./sections/SolutionIntro.jsx"),
  "si",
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
  useRevealOnScroll();

  return (
    <div className="relative min-h-screen bg-[var(--bg)] text-[var(--text)] overflow-x-clip transition-colors duration-300">
      <LandingNav />
      <main>
        <Hero />

        <SafeSection>
          <SolutionIntro />
        </SafeSection>
        <SafeSection>
          <ProblemBlock />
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

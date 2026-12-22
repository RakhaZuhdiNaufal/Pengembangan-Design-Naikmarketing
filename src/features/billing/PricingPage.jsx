import LandingFooter from "../landing/sections/LandingFooter.jsx";
import LandingNav from "../landing/sections/LandingNav.jsx";
import Pricing from "../landing/sections/Pricing.jsx";

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] overflow-x-clip">
      <LandingNav />
      <main>
        <Pricing />
      </main>
      <LandingFooter />
    </div>
  );
}

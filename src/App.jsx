import { useState, useEffect, Suspense } from "react";
import LandingPage from "./landing/LandingPage.jsx";
import lazyWithRetry from "./lazyWithRetry.js";
import { Loader2 } from "lucide-react";

const StudioApp = lazyWithRetry(() => import("./StudioApp.jsx"), "studio");
const ShowcasePage = lazyWithRetry(
  () => import("./landing/ShowcasePage.jsx"),
  "showcase",
);

function isShowcaseRoute() {
  if (typeof window === "undefined") return false;
  const pathname = window.location.pathname || "";
  const hash = window.location.hash || "";
  return (
    pathname === "/showcase" ||
    pathname.startsWith("/showcase/") ||
    hash === "#/showcase" ||
    hash.startsWith("#/showcase/")
  );
}

function isAppRoute() {
  if (typeof window === "undefined") return false;
  const host = window.location.host || "";
  const pathname = window.location.pathname || "";
  const hash = window.location.hash || "";
  return (
    host.startsWith("app.") ||
    pathname === "/app" ||
    pathname.startsWith("/app/") ||
    hash === "#/app" ||
    hash.startsWith("#/app/") ||
    // Checkout ikut rute app supaya gerbang login yang sudah ada dipakai
    // ulang: /api/checkout menolak permintaan tanpa token.
    isCheckoutRoute()
  );
}

function isCheckoutRoute() {
  if (typeof window === "undefined") return false;
  const pathname = window.location.pathname || "";
  const hash = window.location.hash || "";
  return (
    pathname === "/checkout" ||
    hash === "#/checkout" ||
    hash.startsWith("#/checkout?")
  );
}

function StudioLoading() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[var(--bg)] transition-colors duration-300">
      <Loader2 className="w-8 h-8 animate-spin text-[var(--accent)]" />
    </div>
  );
}

export default function App() {
  const [appRoute, setAppRoute] = useState(isAppRoute);
  const [showcaseRoute, setShowcaseRoute] = useState(isShowcaseRoute);

  useEffect(() => {
    const onRouteChange = () => {
      setAppRoute(isAppRoute());
      setShowcaseRoute(isShowcaseRoute());
    };
    window.addEventListener("hashchange", onRouteChange);
    window.addEventListener("popstate", onRouteChange);
    return () => {
      window.removeEventListener("hashchange", onRouteChange);
      window.removeEventListener("popstate", onRouteChange);
    };
  }, []);

  if (showcaseRoute)
    return (
      <Suspense fallback={<StudioLoading />}>
        <ShowcasePage />
      </Suspense>
    );

  if (!appRoute) return <LandingPage />;

  return (
    <Suspense fallback={<StudioLoading />}>
      <StudioApp checkout={isCheckoutRoute()} />
    </Suspense>
  );
}

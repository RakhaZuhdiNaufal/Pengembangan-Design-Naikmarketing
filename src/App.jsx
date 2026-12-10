import { useState, useEffect, Suspense } from "react";
import LandingPage from "./landing/LandingPage.jsx";
import lazyWithRetry from "./lazyWithRetry.js";
import { Loader2 } from "lucide-react";

const StudioApp = lazyWithRetry(() => import("./StudioApp.jsx"), "studio");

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
    hash.startsWith("#/app/")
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

  useEffect(() => {
    const onRouteChange = () => setAppRoute(isAppRoute());
    window.addEventListener("hashchange", onRouteChange);
    window.addEventListener("popstate", onRouteChange);
    return () => {
      window.removeEventListener("hashchange", onRouteChange);
      window.removeEventListener("popstate", onRouteChange);
    };
  }, []);

  if (!appRoute) return <LandingPage />;

  return (
    <Suspense fallback={<StudioLoading />}>
      <StudioApp />
    </Suspense>
  );
}

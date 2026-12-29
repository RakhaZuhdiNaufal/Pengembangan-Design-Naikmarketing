import React from "react";
import ReactDOM from "react-dom/client";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import { loadConfig } from "./config.js";
import { restoreSession } from "./api/auth.js";
import { captureReferral } from "./lib/referral.js";
import "./index.css";

// Alamat lama (#/app, #/showcase) dan host app.* tetap berfungsi.
function redirectLegacyUrl() {
  const { hash, host, pathname } = window.location;
  if (hash.startsWith("#/")) window.history.replaceState(null, "", hash.slice(1));
  else if (host.startsWith("app.") && pathname === "/") window.history.replaceState(null, "", "/app");
}

redirectLegacyUrl();
captureReferral();
restoreSession();

// App diimpor setelah konfigurasi siap: banyak modul membaca CONFIG saat dimuat.
loadConfig()
  .then(() => import("./app/App.jsx"))
  .then(({ default: App }) => {
    ReactDOM.createRoot(document.getElementById("root")).render(
      <React.StrictMode>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </React.StrictMode>,
    );
    window.__DNM_MOUNTED = true;
    requestAnimationFrame(() => {
      const initial = document.getElementById("initial-loader");
      if (!initial) return;
      initial.classList.add("is-hiding");
      setTimeout(() => initial.remove(), 350);
    });
  });

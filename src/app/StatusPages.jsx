import { Link } from "react-router-dom";
import { CONFIG } from "../config.js";

function StatusPage({ title, children }) {
  return (
    <main className="min-h-screen bg-bg text-text flex flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-bold font-headline">{title}</h1>
      {children}
    </main>
  );
}

export const MaintenancePage = () => (
  <StatusPage title="Sedang dalam pemeliharaan">
    <p className="text-sm text-text-mut">{CONFIG.brandName} akan kembali sebentar lagi.</p>
  </StatusPage>
);

export const NotFoundPage = () => (
  <StatusPage title="Halaman tidak ditemukan">
    <Link to="/" className="btn-primary">Kembali ke beranda</Link>
  </StatusPage>
);

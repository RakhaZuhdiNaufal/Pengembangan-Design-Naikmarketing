import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <div className="py-24 text-center">
      <p className="text-sm font-medium text-text">Halaman tidak ditemukan</p>
      <Link to="/dashboard" className="mt-2 inline-block text-sm text-accent hover:underline">
        Kembali ke dashboard
      </Link>
    </div>
  );
}

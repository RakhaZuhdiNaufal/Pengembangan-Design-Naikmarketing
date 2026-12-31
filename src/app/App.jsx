import { Suspense } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { queryClient } from "../api/queryClient.js";
import { API_MOCK } from "../api/client.js";
import { CONFIG } from "../config.js";
import lazyWithRetry from "../lazyWithRetry.js";
import { FullPageLoading } from "../components/feedback.jsx";
import Notice from "../components/Notice.jsx";
import LandingPage from "../features/landing/LandingPage.jsx";
import { ThemeProvider } from "./ThemeContext.jsx";
import { GuestOnly, RequireAuth } from "./guards.jsx";
import { MaintenancePage, NotFoundPage } from "./StatusPages.jsx";

const DemoBadge = API_MOCK ? lazyWithRetry(() => import("../api/mock/DemoBadge.jsx"), "demo") : null;
const ShowcasePage = lazyWithRetry(() => import("../features/landing/ShowcasePage.jsx"), "showcase");
const PricingPage = lazyWithRetry(() => import("../features/billing/PricingPage.jsx"), "pricing");
const RegisterPage = lazyWithRetry(() => import("../features/auth/RegisterPage.jsx"), "register");
const LoginPage = lazyWithRetry(() => import("../features/auth/LoginPage.jsx"), "login");
const VerifyEmailPage = lazyWithRetry(() => import("../features/auth/VerifyEmailPage.jsx"), "verify");
const ForgotPasswordPage = lazyWithRetry(() => import("../features/auth/ForgotPasswordPage.jsx"), "forgot");
const ResetPasswordPage = lazyWithRetry(() => import("../features/auth/ResetPasswordPage.jsx"), "reset");
const StudioApp = lazyWithRetry(() => import("../features/studio/StudioApp.jsx"), "studio");
const HistoryPage = lazyWithRetry(() => import("../features/studio/HistoryPage.jsx"), "history");
const GalleryPage = lazyWithRetry(() => import("../features/generations/GalleryPage.jsx"), "gallery");
const GenerationPage = lazyWithRetry(() => import("../features/generations/GenerationPage.jsx"), "generation");
const BillingPage = lazyWithRetry(() => import("../features/billing/BillingPage.jsx"), "billing");
const CheckoutPage = lazyWithRetry(() => import("../features/billing/CheckoutPage.jsx"), "checkout");
const InvoicesPage = lazyWithRetry(() => import("../features/billing/InvoicesPage.jsx"), "invoices");
const InvoicePage = lazyWithRetry(() => import("../features/billing/InvoicePage.jsx"), "invoice");
const VoucherPage = lazyWithRetry(() => import("../features/billing/VoucherPage.jsx"), "voucher");
const NotificationsPage = lazyWithRetry(
  () => import("../features/notifications/NotificationsPage.jsx"),
  "notifications",
);
const SettingsPage = lazyWithRetry(() => import("../features/profile/SettingsPage.jsx"), "settings");

// Alamat kembali dari Midtrans. Hasilnya ditampilkan di menu Plan & tagihan.
function PaymentFinish() {
  return <Navigate to={`/app/billing${useLocation().search}`} replace />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/showcase" element={<ShowcasePage />} />
      <Route path="/pricing" element={<PricingPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      <Route element={<GuestOnly />}>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>

      <Route element={<RequireAuth />}>
        <Route path="/payment/finish" element={<PaymentFinish />} />
        {/* Dashboard dan studio/:service dirender StudioApp sendiri, supaya
            isian form tidak hilang saat berpindah layanan. */}
        <Route path="/app" element={<StudioApp />}>
          <Route index element={null} />
          <Route path="studio/:service" element={null} />
          <Route path="gallery" element={<GalleryPage />} />
          <Route path="gallery/:id" element={<GenerationPage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="billing" element={<BillingPage />} />
          <Route path="billing/checkout/:planSlug" element={<CheckoutPage />} />
          <Route path="billing/invoices" element={<InvoicesPage />} />
          <Route path="billing/invoices/:id" element={<InvoicePage />} />
          <Route path="voucher" element={<VoucherPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="profile" element={<Navigate to="/app/settings/profile" replace />} />
          <Route path="settings/:section?" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/app" replace />} />
        </Route>
      </Route>

      <Route path="/checkout" element={<Navigate to="/pricing" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Suspense fallback={<FullPageLoading />}>
            {CONFIG.maintenanceMode ? <MaintenancePage /> : <AppRoutes />}
          </Suspense>
          <Notice />
          {DemoBadge && (
            <Suspense fallback={null}>
              <DemoBadge />
            </Suspense>
          )}
        </BrowserRouter>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

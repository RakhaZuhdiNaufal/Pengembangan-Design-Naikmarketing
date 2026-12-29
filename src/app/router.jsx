import { createBrowserRouter, Navigate } from "react-router-dom";
import { RequireAdmin, GuestOnly } from "./guards";
import { AppLayout } from "@/components/layout/AppLayout";
import { LoginPage } from "@/features/auth/LoginPage";
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { UsersPage } from "@/features/users/UsersPage";
import { UserDetailPage } from "@/features/users/UserDetailPage";
import { PlansPage } from "@/features/plans/PlansPage";
import { GenerationsPage } from "@/features/generations/GenerationsPage";
import { OrdersLayout } from "@/features/orders/OrdersLayout";
import { PlanOrdersPage } from "@/features/orders/PlanOrdersPage";
import { OrdersPage } from "@/features/orders/OrdersPage";
import { ProductsPage } from "@/features/products/ProductsPage";
import { VouchersPage } from "@/features/vouchers/VouchersPage";
import { CommissionsPage } from "@/features/commissions/CommissionsPage";
import { SettingsLayout } from "@/features/settings/SettingsLayout";
import { GeneralSettingsPage } from "@/features/settings/GeneralSettingsPage";
import { PaymentSettingsPage } from "@/features/settings/PaymentSettingsPage";
import { AiSettingsPage } from "@/features/settings/AiSettingsPage";
import { EmailSettingsPage } from "@/features/settings/EmailSettingsPage";
import { AccountPage } from "@/features/auth/AccountPage";
import { NotFoundPage } from "@/features/NotFoundPage";

export const router = createBrowserRouter([
  { path: "/login", element: <GuestOnly><LoginPage /></GuestOnly> },
  {
    path: "/",
    element: <RequireAdmin><AppLayout /></RequireAdmin>,
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: "dashboard", element: <DashboardPage /> },
      { path: "users", element: <UsersPage /> },
      { path: "users/:id", element: <UserDetailPage /> },
      {
        path: "orders",
        element: <OrdersLayout />,
        children: [
          { index: true, element: <PlanOrdersPage /> },
          { path: "products", element: <OrdersPage /> },
        ],
      },
      { path: "plans", element: <PlansPage /> },
      { path: "generations", element: <GenerationsPage /> },
      { path: "products", element: <ProductsPage /> },
      { path: "vouchers", element: <VouchersPage /> },
      { path: "commissions", element: <CommissionsPage /> },
      {
        path: "settings",
        element: <SettingsLayout />,
        children: [
          { index: true, element: <Navigate to="general" replace /> },
          { path: "general", element: <GeneralSettingsPage /> },
          { path: "payment", element: <PaymentSettingsPage /> },
          { path: "ai", element: <AiSettingsPage /> },
          { path: "email", element: <EmailSettingsPage /> },
        ],
      },
      { path: "account", element: <AccountPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);

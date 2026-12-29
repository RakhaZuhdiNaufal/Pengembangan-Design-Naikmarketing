import { LayoutDashboard, Users, ShoppingCart, Layers, Sparkles, Package, Ticket, HandCoins, Settings } from "lucide-react";

export const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/users", label: "User", icon: Users },
  { to: "/orders", label: "Transaksi", icon: ShoppingCart },
  { to: "/plans", label: "Plan & Kuota", icon: Layers },
  { to: "/generations", label: "Pemakaian AI", icon: Sparkles },
  { to: "/products", label: "Paket", icon: Package },
  { to: "/vouchers", label: "Voucher", icon: Ticket },
  { to: "/commissions", label: "Komisi Affiliate", icon: HandCoins },
  { to: "/settings", label: "Pengaturan", icon: Settings },
];

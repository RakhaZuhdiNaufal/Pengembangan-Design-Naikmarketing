import { Outlet } from "react-router-dom";
import { PageHeader } from "@/components/ui/PageHeader";
import { TabNav } from "@/components/ui/TabNav";

const TABS = [
  ["/orders", "Plan", true],
  ["/orders/products", "Paket"],
];

export function OrdersLayout() {
  return (
    <>
      <PageHeader title="Transaksi" description="Order pembayaran Midtrans. Status lunas diubah otomatis oleh webhook." />
      <TabNav label="Jenis transaksi" tabs={TABS} />
      <Outlet />
    </>
  );
}

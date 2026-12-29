import { Outlet } from "react-router-dom";
import { PageHeader } from "@/components/ui/PageHeader";
import { TabNav } from "@/components/ui/TabNav";

const TABS = [
  ["/settings/general", "Umum"],
  ["/settings/payment", "Pembayaran"],
  ["/settings/ai", "AI"],
  ["/settings/email", "Email"],
];

export function SettingsLayout() {
  return (
    <>
      <PageHeader title="Pengaturan" description="Brand, pembayaran, AI, dan email aplikasi." />
      <TabNav label="Grup pengaturan" tabs={TABS} />
      <Outlet />
    </>
  );
}

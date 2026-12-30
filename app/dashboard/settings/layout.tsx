import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/panel";
import { SettingsTabs } from "@/features/account/components/settings-tabs";
import { Screen } from "@/features/shell/components/screen";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsLayout({ children }: LayoutProps<"/dashboard/settings">) {
  return (
    <Screen>
      <PageHeader title="Settings" />
      <SettingsTabs />
      {children}
    </Screen>
  );
}

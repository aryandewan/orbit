import { Suspense } from "react";
import { appHost } from "@/config/site";
import { AccountSettings } from "@/features/account/components/account-settings";
import { PanelSkeleton } from "@/features/account/components/settings-tabs";
import { hasPassword } from "@/features/account/sign-in-methods";
import { requireCreator } from "@/features/auth/session";
import { createSessionClient } from "@/lib/supabase/server";

async function Account({ searchParams }: PageProps<"/dashboard/settings">) {
  const { username, email } = await requireCreator();
  const { email: result } = await searchParams;
  return (
    <AccountSettings
      username={username}
      host={appHost()}
      email={email}
      hasPassword={await hasPassword(await createSessionClient())}
      emailResult={result === "changed" || result === "half" ? result : null}
    />
  );
}

export default function AccountPage(props: PageProps<"/dashboard/settings">) {
  return (
    <Suspense fallback={<PanelSkeleton />}>
      <Account {...props} />
    </Suspense>
  );
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getAccount } from "@/features/auth/session";
import { getSyncStatus } from "@/features/integrations/instagram/status";
import { loadJourneys } from "@/features/journeys/queries";
import { byId } from "@/lib/collections";
import { OnboardingFlow } from "@/features/onboarding/components/onboarding-flow";
import { loadPage } from "@/features/profiles/queries";
import { createSessionClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Set up your page", robots: { index: false } };

async function Setup() {
  const account = await getAccount();
  if (account.onboarded) redirect("/dashboard");
  const db = await createSessionClient();
  const [page, journeys, status] = await Promise.all([loadPage(db, account.userId), loadJourneys(db), getSyncStatus(db)]);
  return (
    <OnboardingFlow
      // A new address starts the flow again with that address.
      key={account.username}
      username={account.username}
      step={account.onboardingStep}
      revision={page.revision}
      content={page.content}
      journeys={byId(journeys.filter((journey) => journey.visibility === "public"))}
      instagramUsername={status && status.account.status !== "disconnected" ? status.account.username : null}
    />
  );
}

export default function OnboardingPage() {
  return (
    <Suspense>
      <Setup />
    </Suspense>
  );
}

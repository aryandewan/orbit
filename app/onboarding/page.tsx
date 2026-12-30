import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getAccount } from "@/features/auth/session";
import { loadOwnSource } from "@/features/growth/attribution";
import { isInstagramConfigured } from "@/features/integrations/instagram/credentials";
import { getSyncStatus } from "@/features/integrations/instagram/status";
import { loadJourneys } from "@/features/journeys/queries";
import { byId } from "@/lib/collections";
import { OnboardingFlow } from "@/features/onboarding/components/onboarding-flow";
import { loadPage } from "@/features/profiles/queries";
import { createSessionClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Set up your page", robots: { index: false } };

async function Setup({ searchParams }: Pick<PageProps<"/onboarding">, "searchParams">) {
  const [account, query] = await Promise.all([getAccount(), searchParams]);
  if (account.onboarded) redirect("/dashboard");
  const db = await createSessionClient();
  // Someone who came from a journey has already said what they want to make.
  const fresh = account.onboardingStep === "start" && !query.step && isInstagramConfigured();
  const [page, journeys, status, source] = await Promise.all([
    loadPage(db, account.userId),
    loadJourneys(db),
    getSyncStatus(db),
    fresh ? loadOwnSource(db) : null,
  ]);
  if (source && source.via !== "page" && !status) redirect("/onboarding/instagram");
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

export default function OnboardingPage({ searchParams }: PageProps<"/onboarding">) {
  return (
    <Suspense>
      <Setup searchParams={searchParams} />
    </Suspense>
  );
}

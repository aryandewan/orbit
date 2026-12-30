import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/panel";
import { requireCreator } from "@/features/auth/session";
import { getSyncStatus } from "@/features/integrations/instagram/status";
import { JourneyRow, NoJourneys, SuggestionRow } from "@/features/journeys/components/journey-list";
import { loadJourneys, loadSuggestions } from "@/features/journeys/queries";
import { Screen, ScreenSkeleton } from "@/features/shell/components/screen";
import { createSessionClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Journeys" };

async function Journeys() {
  await requireCreator();
  const db = await createSessionClient();
  const [status, journeys, suggestions, reels] = await Promise.all([
    getSyncStatus(db),
    loadJourneys(db),
    loadSuggestions(db),
    db.from("media_items").select("id", { count: "exact", head: true }).eq("import_status", "imported"),
  ]);
  const empty = journeys.length === 0 && suggestions.length === 0;
  return (
    <Screen>
      <PageHeader
        title="Journeys"
        lead={empty ? "They show up here by themselves." : "Found in your Reels. New episodes join when you post."}
        actions={
          reels.count ? (
            <Link href="/dashboard/journeys/reels" className={buttonVariants({ variant: "light" })}>
              All {reels.count} Reels
            </Link>
          ) : null
        }
      />
      {suggestions.map((suggestion) => (
        <SuggestionRow key={suggestion.id} suggestion={suggestion} />
      ))}
      {journeys.map((journey) => (
        <JourneyRow key={journey.id} journey={journey} />
      ))}
      {empty ? <NoJourneys connected={status !== null && status.account.status !== "disconnected"} /> : null}
    </Screen>
  );
}

export default function JourneysPage() {
  return (
    <Suspense fallback={<ScreenSkeleton panels={3} />}>
      <Journeys />
    </Suspense>
  );
}

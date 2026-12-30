import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink } from "@/components/back-link";
import { appUrl } from "@/config/site";
import { requireCreator } from "@/features/auth/session";
import { JourneyManager } from "@/features/journeys/components/journey-manager";
import { loadJourney, loadLibrary } from "@/features/journeys/queries";
import { Screen, ScreenSkeleton } from "@/features/shell/components/screen";
import { createSessionClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Journey" };
type Props = PageProps<"/dashboard/journeys/[journeyId]">;

async function Journey({ params }: Props) {
  const { userId, username } = await requireCreator();
  const { journeyId } = await params;
  const db = await createSessionClient();
  const [journey, library, page] = await Promise.all([
    z.uuid().safeParse(journeyId).success ? loadJourney(db, journeyId) : null,
    loadLibrary(db),
    db.from("published_profiles").select("is_live").eq("profile_id", userId).maybeSingle(),
  ]);
  // Removed, or never theirs. Row level security makes the two look the same.
  if (!journey) redirect("/dashboard/journeys");
  const path = `/${username}/journey/${journey.slug}`;
  return (
    <Screen>
      <BackLink href="/dashboard/journeys">Journeys</BackLink>
      <JourneyManager
        journey={journey}
        loose={library.filter((reel) => !reel.journey && !reel.hidden)}
        path={path}
        url={appUrl(path)}
        pageIsLive={page.data?.is_live === true}
      />
    </Screen>
  );
}

export default function JourneyPage(props: Props) {
  return (
    <Suspense fallback={<ScreenSkeleton panels={2} />}>
      <Journey {...props} />
    </Suspense>
  );
}

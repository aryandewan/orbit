import type { Metadata } from "next";
import { Suspense } from "react";
import { PrivacySettings } from "@/features/account/components/privacy-settings";
import { PanelSkeleton } from "@/features/account/components/settings-tabs";
import { requireCreator } from "@/features/auth/session";
import { loadJourneys, loadLibrary } from "@/features/journeys/queries";
import { createSessionClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Privacy settings" };

async function Privacy() {
  const { userId } = await requireCreator();
  const db = await createSessionClient();
  const [journeys, library, settings, live] = await Promise.all([
    loadJourneys(db),
    loadLibrary(db),
    db.from("profile_settings").select("search_indexing").eq("profile_id", userId).maybeSingle(),
    db.from("published_profiles").select("is_live").eq("profile_id", userId).maybeSingle(),
  ]);
  if (settings.error || live.error) throw new Error("Could not load privacy settings", { cause: settings.error ?? live.error });
  return (
    <PrivacySettings
      journeys={journeys.map(({ id, title, visibility, episodes }) => ({ id, title, visibility, episodes: episodes.length, coverUrl: episodes.at(-1)?.coverUrl ?? null }))}
      hidden={library.filter((reel) => reel.hidden)}
      page={!live.data ? "never" : live.data.is_live ? "live" : "down"}
      searchIndexing={settings.data?.search_indexing ?? true}
    />
  );
}

export default function PrivacySettingsPage() {
  return (
    <Suspense fallback={<PanelSkeleton />}>
      <Privacy />
    </Suspense>
  );
}

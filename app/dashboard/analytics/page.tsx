import type { Metadata } from "next";
import { Suspense } from "react";
import { appHost, appUrl } from "@/config/site";
import { rangeOf } from "@/features/analytics/chart";
import { AnalyticsView } from "@/features/analytics/components/analytics-view";
import { nameSources, nameTaps } from "@/features/analytics/labels";
import { loadAnalytics, type AnalyticsReport } from "@/features/analytics/queries";
import { requireCreator } from "@/features/auth/session";
import { loadJourneys } from "@/features/journeys/queries";
import { captionLine } from "@/features/journeys/episode-title";
import { loadPage } from "@/features/profiles/queries";
import { Screen, ScreenSkeleton } from "@/features/shell/components/screen";
import { byId } from "@/lib/collections";
import { isoDay } from "@/lib/dates";
import { requestTime } from "@/lib/now";
import { createSessionClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Analytics" };
const DAY = 86_400_000;

async function Analytics({ searchParams }: PageProps<"/dashboard/analytics">) {
  const { userId, username } = await requireCreator();
  const range = rangeOf((await searchParams).days);
  const db = await createSessionClient();
  const today = await requestTime();
  const back = (days: number) => isoDay(today - (days - 1) * DAY);
  const [report, journeys, page] = await Promise.all([
    loadAnalytics(db, back(range.days), isoDay(today)),
    loadJourneys(db),
    loadPage(db, userId),
  ]);
  const own = byId(journeys);
  const episodes = new Map(journeys.flatMap((journey) => journey.episodes.map((episode) => [episode.id, { ...episode, journey: journey.title }] as const)));
  const any = (found: AnalyticsReport) => Object.values(found.totals).some((total) => total > 0);
  const ever = any(report) || (range.days < 365 && any(await loadAnalytics(db, back(365), isoDay(today))));

  return (
    <Screen>
      <AnalyticsView
        range={range.value}
        daily={report.daily}
        journeys={report.journeys.map(({ journeyId, title, views, opens, outbound }) => ({
          id: journeyId,
          title,
          coverUrl: own[journeyId]?.episodes.at(-1)?.coverUrl ?? null,
          views,
          opens,
          outbound,
        }))}
        episodes={report.episodes
          .filter((episode) => episode.opens > 0)
          .slice(0, 6)
          .map(({ mediaId, caption, coverUrl, opens }) => {
            const episode = episodes.get(mediaId);
            return { id: mediaId, name: episode?.name ?? (episode?.line || captionLine(caption, 40) || "No caption"), line: (episode?.name && episode.line) || episode?.journey || "", coverUrl, opens };
          })}
        taps={nameTaps(report.widgets, page.content.widgets, Object.fromEntries(journeys.map((journey) => [journey.id, journey.title]))).slice(0, 10)}
        sources={nameSources(report.referrers)}
        neverVisited={!ever}
        live={page.published?.isLive === true}
        address={`${appHost()}/${username}`}
        url={appUrl(`/${username}`)}
      />
    </Screen>
  );
}

export default function AnalyticsPage(props: PageProps<"/dashboard/analytics">) {
  return (
    <Suspense fallback={<ScreenSkeleton panels={2} />}>
      <Analytics {...props} />
    </Suspense>
  );
}

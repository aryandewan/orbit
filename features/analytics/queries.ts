import "server-only";
import { z } from "zod";
import type { createSessionClient } from "@/lib/supabase/server";

type Db = Awaited<ReturnType<typeof createSessionClient>>;

const report = z.object({
  totals: z.object({
    profileViews: z.number(),
    linkClicks: z.number(),
    journeyWidgetClicks: z.number(),
    journeyViews: z.number(),
    episodeOpens: z.number(),
    episodeOutbound: z.number(),
  }),
  daily: z.array(
    z.object({
      day: z.string(),
      profileViews: z.number(),
      taps: z.number(),
      journeyViews: z.number(),
      episodeOpens: z.number(),
      episodeOutbound: z.number(),
    }),
  ),
  widgets: z.array(z.object({ widgetId: z.string(), target: z.string().nullable(), clicks: z.number() })),
  journeys: z.array(
    z.object({ journeyId: z.string(), title: z.string(), views: z.number(), opens: z.number(), outbound: z.number() }),
  ),
  episodes: z.array(
    z.object({ mediaId: z.string(), caption: z.string().nullable(), coverUrl: z.string().nullable(), opens: z.number(), outbound: z.number() }),
  ),
  referrers: z.array(z.object({ host: z.string().nullable(), views: z.number() })),
});
export type AnalyticsReport = z.infer<typeof report>;

/** Orbit's own counts for whole UTC days, both ends included. */
export async function loadAnalytics(db: Db, from: string, to: string): Promise<AnalyticsReport> {
  const { data, error } = await db.rpc("get_analytics", { p_from: from, p_to: to });
  if (error) throw new Error("Could not load analytics", { cause: error });
  return report.parse(data);
}

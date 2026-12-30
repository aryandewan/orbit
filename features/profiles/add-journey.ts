import "server-only";
import { createWidget } from "@/features/widgets/registry";
import type { createSessionClient } from "@/lib/supabase/server";
import { loadPage } from "./queries";
import { publishDraft, writeDraft } from "./write";

type Db = Awaited<ReturnType<typeof createSessionClient>>;

/**
 * "On my page" has to mean the journey is really there. This adds it to the
 * draft and, when the live page has no other changes waiting, puts it live.
 *
 *   live: visitors can see it now.
 *   draft: it's on the page, but the page has changes that aren't live yet.
 */
export async function addJourneyToPage(db: Db, userId: string, journeyId: string): Promise<"live" | "draft" | "failed"> {
  const page = await loadPage(db, userId);
  const upToDate = page.published?.isLive === true && page.published.revision === page.revision;
  if (page.content.widgets.some((widget) => widget.type === "journey" && widget.journeyId === journeyId && widget.isVisible)) {
    return upToDate ? "live" : "draft";
  }
  const saved = await writeDraft(db, userId, page.revision, {
    ...page.content,
    widgets: [...page.content.widgets, createWidget({ type: "journey", journeyId })],
  });
  if (!saved.ok) return "failed";
  if (!upToDate) return "draft";
  return (await publishDraft(db, saved.data.revision)).ok ? "live" : "draft";
}

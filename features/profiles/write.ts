import "server-only";
import { fail, ok, SOMETHING_BROKE, type ActionResult } from "@/lib/result";
import { errorName, log } from "@/lib/log";
import type { createSessionClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";
import { pageContentSchema, type PageContent } from "./document";

type Db = Awaited<ReturnType<typeof createSessionClient>>;

export const CHANGED_ELSEWHERE = "This page was changed in another tab. Load the newer version to carry on.";

/** Every picture a page points at. */
export function picturesOf(content: PageContent): string[] {
  const paths = [content.avatarPath, content.appearance.picture];
  for (const widget of content.widgets) {
    if (widget.type === "image" || widget.type === "project") paths.push(widget.config.path);
  }
  return paths.filter((path): path is string => path !== null);
}

/** Saves the working copy, unless someone saved a newer one first. */
export async function writeDraft(db: Db, userId: string, revision: number, input: unknown): Promise<ActionResult<{ revision: number }>> {
  const parsed = pageContentSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", parsed.error.issues[0]?.message ?? "Something on the page isn't right.");
  const content = parsed.data;
  if (picturesOf(content).some((path) => !path.startsWith(`${userId}/`))) {
    return fail("invalid", "That picture isn't yours. Upload it again.");
  }

  const { data, error } = await db.rpc("save_profile_draft", {
    p_expected_revision: revision,
    p_display_name: content.displayName,
    p_bio: content.bio,
    p_avatar_path: content.avatarPath as string,
    p_appearance: content.appearance as Json,
    p_widgets: content.widgets as unknown as Json,
  });
  if (error) {
    if (error.message.includes("revision_conflict")) return fail("conflict", CHANGED_ELSEWHERE);
    if (error.code === "23503") return fail("journey_gone", "One of those journeys was removed. Load the page again.");
    log("error", "draft.save_failed", { code: errorName(error) });
    return fail("unavailable", SOMETHING_BROKE);
  }
  return ok({ revision: data });
}

export async function publishDraft(db: Db, revision: number): Promise<ActionResult<{ publishedAt: string }>> {
  const { data, error } = await db.rpc("publish_profile", { p_expected_revision: revision });
  if (error) {
    if (error.message.includes("revision_conflict")) return fail("conflict", CHANGED_ELSEWHERE);
    if (error.message.includes("display_name_required")) return fail("name", "Add your name first, so people know whose page it is.");
    if (error.message.includes("username_required")) return fail("username", "Choose an address first.");
    log("error", "page.publish_failed", { code: errorName(error) });
    return fail("unavailable", SOMETHING_BROKE);
  }
  return ok({ publishedAt: data });
}

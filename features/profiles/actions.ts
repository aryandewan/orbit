"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { getAccount } from "@/features/auth/session";
import { removeUnusedPictures } from "@/features/media/cleanup";
import { errorName, log } from "@/lib/log";
import { fail, ok, SOMETHING_BROKE, type ActionResult } from "@/lib/result";
import { createSessionClient } from "@/lib/supabase/server";
import { updatePage } from "./cache-tags";
import { publishDraft, writeDraft } from "./write";

const revisionSchema = z.number().int().positive();

export async function saveDraft(revision: number, content: unknown): Promise<ActionResult<{ revision: number }>> {
  const { userId } = await getAccount();
  if (!revisionSchema.safeParse(revision).success) return fail("invalid", SOMETHING_BROKE);
  return writeDraft(await createSessionClient(), userId, revision, content);
}

export async function publishPage(revision: number): Promise<ActionResult<{ publishedAt: string }>> {
  const { userId, username } = await getAccount();
  if (!revisionSchema.safeParse(revision).success) return fail("invalid", SOMETHING_BROKE);
  const result = await publishDraft(await createSessionClient(), revision);
  if (result.ok && username) {
    updatePage(username);
    after(() => removeUnusedPictures(userId));
  }
  return result;
}

/** Takes the whole page down, or puts it back. Nothing on it is lost. */
export async function setPageLive(live: boolean): Promise<ActionResult> {
  const { username } = await getAccount();
  const db = await createSessionClient();
  const { error } = await db.rpc("set_profile_live", { p_live: live === true });
  if (error) {
    if (error.message.includes("not_published")) return fail("not_published", "Put your page live from the editor first.");
    log("error", "page.set_live_failed", { code: errorName(error) });
    return fail("unavailable", SOMETHING_BROKE);
  }
  updatePage(username);
  refresh();
  return ok();
}

export async function setSearchIndexing(allowed: boolean): Promise<ActionResult> {
  const { username } = await getAccount();
  const db = await createSessionClient();
  const { error } = await db.rpc("update_profile_settings", { p_search_indexing: allowed === true });
  if (error) {
    log("error", "page.set_indexing_failed", { code: errorName(error) });
    return fail("unavailable", SOMETHING_BROKE);
  }
  updatePage(username);
  refresh();
  return ok();
}

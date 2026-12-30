"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { getAccount, getLiveUser } from "@/features/auth/session";
import { updatePage } from "@/features/profiles/cache-tags";
import { errorName, log } from "@/lib/log";
import { fail, ok, SOMETHING_BROKE, type ActionResult } from "@/lib/result";
import { createAdminClient } from "@/lib/supabase/admin";
import { createSessionClient } from "@/lib/supabase/server";
import { choosePendingAccount } from "./connect";
import { graphFromEnv, isInstagramConfigured } from "./credentials";
import { runAndRefresh } from "./run";

/** Finishes connecting when someone shared more than one account with Orbit. */
export async function chooseInstagramAccount(input: unknown): Promise<ActionResult> {
  const { userId } = await getAccount();
  if (!(await getLiveUser())) redirect("/login");
  const parsed = z.object({ id: z.string().regex(/^\d{1,40}$/), from: z.enum(["onboarding", "settings"]) }).safeParse(input);
  if (!parsed.success || !isInstagramConfigured()) return fail("invalid", SOMETHING_BROKE);
  const outcome = await choosePendingAccount({ admin: createAdminClient(), graph: graphFromEnv() }, userId, parsed.data.id);
  if (outcome.result === "linked" && outcome.jobId) {
    const { jobId } = outcome;
    after(() => runAndRefresh(jobId));
  }
  redirect(`/onboarding/instagram?from=${parsed.data.from}&result=${outcome.result}`);
}

const disconnectSchema = z.object({ accountId: z.uuid(), deleteContent: z.boolean() });

/**
 * Forgets the token right away. With `deleteContent` the imported Reels and
 * the journeys made from them go too; without it they stay as they are.
 */
export async function disconnectInstagram(input: unknown): Promise<ActionResult> {
  const { userId, username } = await getAccount();
  if (!(await getLiveUser())) redirect("/login");
  const parsed = disconnectSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", SOMETHING_BROKE);
  const { data, error } = await createAdminClient().rpc("disconnect_instagram_account", {
    p_account_id: parsed.data.accountId,
    p_profile_id: userId,
    p_delete_content: parsed.data.deleteContent,
  });
  if (!error && data === false) return fail("not_found", "That account is already disconnected.");
  if (error) {
    log("error", "instagram.disconnect_failed", { code: errorName(error) });
    return fail("unavailable", SOMETHING_BROKE);
  }
  log("info", "instagram.disconnected", { account: parsed.data.accountId, deleted: parsed.data.deleteContent });
  updatePage(username);
  refresh();
  return ok();
}

const preferencesSchema = z.object({ syncEnabled: z.boolean(), autoAddEpisodes: z.boolean(), suggestJourneys: z.boolean() });

export async function updateSyncPreferences(input: unknown): Promise<ActionResult> {
  await getAccount();
  const parsed = preferencesSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", SOMETHING_BROKE);
  const db = await createSessionClient();
  const { error } = await db.rpc("update_sync_preferences", {
    p_sync_enabled: parsed.data.syncEnabled,
    p_auto_add_episodes: parsed.data.autoAddEpisodes,
    p_suggest_journeys: parsed.data.suggestJourneys,
  });
  if (error) {
    log("error", "instagram.preferences_failed", { code: errorName(error) });
    return fail("unavailable", SOMETHING_BROKE);
  }
  refresh();
  return ok();
}

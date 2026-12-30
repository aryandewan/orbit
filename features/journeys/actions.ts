"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getAccount, type Account } from "@/features/auth/session";
import { addJourneyToPage } from "@/features/profiles/add-journey";
import { updatePage } from "@/features/profiles/cache-tags";
import { errorName, log } from "@/lib/log";
import { fail, ok, SOMETHING_BROKE, type ActionResult } from "@/lib/result";
import { createSessionClient } from "@/lib/supabase/server";
import { markerFor } from "./detection/match";
import { signatureSchema } from "./detection/signature";

const titleSchema = z.string().trim().min(1, "Give it a name.").max(80, "Keep the name under 80 characters.");
const visibilitySchema = z.enum(["private", "link", "public"]);
const ids = z.array(z.uuid()).max(5000);

type Where = "live" | "draft" | "failed" | null;

/** Journeys show up on public pages, so every change refreshes them. */
function changed(account: Account) {
  updatePage(account.username);
  refresh();
}

function problem(event: string, error: { message: string; code?: string }) {
  if (error.message.includes("not_found")) return fail("not_found", "That's gone already. Load the page again.");
  if (error.message.includes("journey_empty")) return fail("empty", "A journey needs at least one Reel.");
  if (error.message.includes("in_another_journey")) return fail("in_another_journey", "That Reel is in another journey. Take it out there first.");
  log("error", event, { code: errorName(error) });
  return fail("unavailable", SOMETHING_BROKE);
}

const invalid = (error: z.ZodError) => fail("invalid", error.issues[0]?.message ?? SOMETHING_BROKE);

const keepSchema = z.object({
  candidateId: z.uuid(),
  title: titleSchema,
  visibility: visibilitySchema,
  included: ids.min(1, "A journey needs at least one Reel."),
  excluded: ids,
});

/** The creator says yes. Nothing becomes a journey any other way. */
export async function keepSuggestion(input: unknown): Promise<ActionResult<{ journeyId: string; slug: string; page: Where }>> {
  const account = await getAccount();
  const parsed = keepSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { candidateId, title, visibility, included, excluded } = parsed.data;
  const db = await createSessionClient();
  const { data, error } = await db
    .rpc("confirm_journey_candidate", {
      p_candidate_id: candidateId,
      p_title: title,
      p_visibility: visibility,
      p_included: included,
      p_excluded: excluded,
    })
    .single();
  if (error) return problem("journey.keep_failed", error);
  const page = visibility === "public" ? await addJourneyToPage(db, account.userId, data.journey_id) : null;
  changed(account);
  return ok({ journeyId: data.journey_id, slug: data.journey_slug, page });
}

/** Takes back a "Keep it": the journey goes and the suggestion returns. */
export async function undoKeep(input: unknown): Promise<ActionResult> {
  const account = await getAccount();
  const parsed = z.object({ journeyId: z.uuid(), candidateId: z.uuid() }).safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const db = await createSessionClient();
  const removed = await db.rpc("delete_journey", { p_journey_id: parsed.data.journeyId });
  if (removed.error) return problem("journey.undo_failed", removed.error);
  const reopened = await db.rpc("set_candidate_dismissed", { p_candidate_id: parsed.data.candidateId, p_dismissed: false });
  if (reopened.error) return problem("journey.undo_failed", reopened.error);
  changed(account);
  return ok();
}

export async function setSuggestionDismissed(candidateId: string, dismissed: boolean): Promise<ActionResult> {
  await getAccount();
  if (!z.uuid().safeParse(candidateId).success) return fail("invalid", SOMETHING_BROKE);
  const db = await createSessionClient();
  const { error } = await db.rpc("set_candidate_dismissed", { p_candidate_id: candidateId, p_dismissed: dismissed === true });
  if (error) return problem("journey.dismiss_failed", error);
  refresh();
  return ok();
}

const updateSchema = z.object({
  journeyId: z.uuid(),
  title: titleSchema.optional(),
  visibility: visibilitySchema.optional(),
  autoAdd: z.boolean().optional(),
});

export async function updateJourney(input: unknown): Promise<ActionResult<{ slug: string; page: Where }>> {
  const account = await getAccount();
  const parsed = updateSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { journeyId, title, visibility, autoAdd } = parsed.data;
  const db = await createSessionClient();
  const { data, error } = await db.rpc("update_journey", {
    p_journey_id: journeyId,
    p_title: title,
    p_visibility: visibility,
    p_auto_add: autoAdd,
  });
  if (error) return problem("journey.update_failed", error);
  const page = visibility === "public" ? await addJourneyToPage(db, account.userId, journeyId) : null;
  changed(account);
  return ok({ slug: data, page });
}

/** Removes the journey from Orbit. The Reels stay, here and on Instagram. */
export async function deleteJourney(journeyId: string): Promise<ActionResult> {
  const account = await getAccount();
  if (!z.uuid().safeParse(journeyId).success) return fail("invalid", SOMETHING_BROKE);
  const db = await createSessionClient();
  const { error } = await db.rpc("delete_journey", { p_journey_id: journeyId });
  if (error) return problem("journey.delete_failed", error);
  changed(account);
  return ok();
}

const decideSchema = z.object({
  journeyId: z.uuid(),
  mediaId: z.uuid(),
  status: z.enum(["included", "suggested", "rejected"]),
});

/** Yes, no, or undecided about one imported Reel. Syncs never overrule it. */
export async function decideReel(input: unknown): Promise<ActionResult> {
  const account = await getAccount();
  const parsed = decideSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { journeyId, mediaId, status } = parsed.data;
  const db = await createSessionClient();

  // The number comes from the Reel's own caption, never from the browser.
  const [journey, media] = await Promise.all([
    db.from("journeys").select("signature").eq("id", journeyId).maybeSingle(),
    db.from("media_items").select("caption").eq("id", mediaId).maybeSingle(),
  ]);
  const signature = signatureSchema.safeParse(journey.data?.signature);
  const marker = signature.success ? markerFor(media.data?.caption ?? null, signature.data.label) : null;

  const { error } = await db.rpc("decide_journey_media", {
    p_journey_id: journeyId,
    p_media_id: mediaId,
    p_status: status,
    p_episode_label: marker?.label,
    p_episode_number: marker?.number,
  });
  if (error) return problem("journey.decide_failed", error);
  changed(account);
  return ok();
}

const numberSchema = z.object({
  journeyId: z.uuid(),
  mediaId: z.uuid(),
  number: z.number().int().min(0).max(100_000).nullable(),
});

export async function correctNumber(input: unknown): Promise<ActionResult> {
  const account = await getAccount();
  const parsed = numberSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", "Use a whole number, or leave it empty.");
  const db = await createSessionClient();
  const { error } = await db.rpc("correct_episode_number", {
    p_journey_id: parsed.data.journeyId,
    p_media_id: parsed.data.mediaId,
    p_episode_number: parsed.data.number as number,
  });
  if (error) return problem("journey.number_failed", error);
  changed(account);
  return ok();
}

/** A hidden Reel appears nowhere on Orbit. It stays on Instagram as it was. */
export async function setReelHidden(mediaId: string, hidden: boolean): Promise<ActionResult> {
  const account = await getAccount();
  if (!z.uuid().safeParse(mediaId).success) return fail("invalid", SOMETHING_BROKE);
  const db = await createSessionClient();
  const { error } = await db.rpc("set_media_hidden", { p_media_id: mediaId, p_hidden: hidden === true });
  if (error) return problem("reel.hide_failed", error);
  changed(account);
  return ok();
}

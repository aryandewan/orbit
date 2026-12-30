"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { usernameSchema } from "@/features/auth/schemas";
import { getAccount } from "@/features/auth/session";
import { updatePage } from "@/features/profiles/cache-tags";
import { publishDraft, writeDraft } from "@/features/profiles/write";
import { errorName, log } from "@/lib/log";
import { fail, ok, SOMETHING_BROKE, type ActionResult } from "@/lib/result";
import { createSessionClient } from "@/lib/supabase/server";

type Db = Awaited<ReturnType<typeof createSessionClient>>;

const saveSchema = z.object({
  revision: z.number().int().positive(),
  content: z.unknown(),
  /** The step to come back to. */
  next: z.enum(["identity", "links", "look"]),
});

/** Keeps what was typed and remembers where to carry on. */
export async function saveOnboarding(input: unknown): Promise<ActionResult<{ revision: number }>> {
  const { userId } = await getAccount();
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", SOMETHING_BROKE);
  const db = await createSessionClient();
  const saved = await writeDraft(db, userId, parsed.data.revision, parsed.data.content);
  if (saved.ok) await rememberStep(db, parsed.data.next);
  return saved;
}

const finishSchema = z.object({
  revision: z.number().int().positive(),
  content: z.unknown(),
  publish: z.boolean(),
});

export async function finishOnboarding(input: unknown): Promise<ActionResult> {
  const { userId, username } = await getAccount();
  const parsed = finishSchema.safeParse(input);
  if (!parsed.success || !username) return fail("invalid", SOMETHING_BROKE);
  const db = await createSessionClient();
  const saved = await writeDraft(db, userId, parsed.data.revision, parsed.data.content);
  if (!saved.ok) return saved;
  if (parsed.data.publish) {
    const published = await publishDraft(db, saved.data.revision);
    if (!published.ok) return published;
    updatePage(username);
  }
  if (!(await rememberStep(db, "done"))) return fail("unavailable", SOMETHING_BROKE);
  redirect(parsed.data.publish ? "/onboarding/live" : "/dashboard");
}

/** For people whose address was taken before they confirmed, or who came with Google. */
export async function claimAddress(input: unknown): Promise<ActionResult> {
  const { username: previous } = await getAccount();
  const username = usernameSchema.safeParse(input);
  if (!username.success) return fail("username", username.error.issues[0].message);
  const db = await createSessionClient();
  const { data, error } = await db.rpc("claim_username", { p_username: username.data });
  if (error) {
    log("error", "username.claim_failed", { code: errorName(error) });
    return fail("unavailable", SOMETHING_BROKE);
  }
  if (data === "reserved") return fail("username", "Orbit keeps that one. Try another.");
  if (data !== "ok") return fail("username", "Someone just took that one. Try another.");
  updatePage(previous);
  updatePage(username.data);
  return ok();
}

async function rememberStep(db: Db, step: string): Promise<boolean> {
  const { error } = await db.rpc("set_onboarding_step", { p_step: step });
  if (error) log("error", "onboarding.step_failed", { code: errorName(error) });
  return !error;
}

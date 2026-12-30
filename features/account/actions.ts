"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { emailSchema, newPasswordSchema } from "@/features/auth/schemas";
import { getAccount } from "@/features/auth/session";
import { removeAllPictures } from "@/features/media/cleanup";
import { updatePage } from "@/features/profiles/cache-tags";
import { errorName, log } from "@/lib/log";
import { fail, ok, SOMETHING_BROKE, type ActionResult } from "@/lib/result";
import { allow, TOO_MANY } from "@/lib/security/request";
import { createAdminClient } from "@/lib/supabase/admin";
import { createPublicClient } from "@/lib/supabase/public";
import { createSessionClient } from "@/lib/supabase/server";
import { hasPassword } from "./sign-in-methods";

const wrongPassword = () => fail("password", "That isn’t your current password.", "current");

/** Checks a password without touching the session that asked. */
async function isPassword(userId: string, email: string, password: string): Promise<ActionResult> {
  if (!(await allow("passwordCheck", userId))) return fail("rate_limited", TOO_MANY);
  const probe = createPublicClient();
  const { data, error } = await probe.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === "invalid_credentials") return wrongPassword();
    log("warn", "account.password_check", { code: errorName(error) });
    return fail("unavailable", SOMETHING_BROKE);
  }
  await probe.auth.signOut({ scope: "local" });
  return data.user?.id === userId ? ok() : wrongPassword();
}

const passwordSchema = z.object({ current: z.string().min(1, "Enter your current password.").max(200), next: newPasswordSchema });

export async function changePassword(input: unknown): Promise<ActionResult> {
  const { userId, email } = await getAccount();
  const parsed = passwordSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", parsed.error.issues[0].message, String(parsed.error.issues[0].path[0]));
  const checked = await isPassword(userId, email, parsed.data.current);
  if (!checked.ok) return checked;

  const supabase = await createSessionClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.next, current_password: parsed.data.current });
  if (error) {
    if (error.code === "same_password") return fail("password", "That’s the password you have now. Pick a new one.", "next");
    if (error.code === "weak_password") return fail("password", "That password is too easy to guess. Try a longer one.", "next");
    log("warn", "account.change_password", { code: errorName(error) });
    return fail("unavailable", SOMETHING_BROKE);
  }
  // Anyone who was signed in with the old password no longer is.
  await supabase.auth.signOut({ scope: "others" });
  return ok();
}

/** Sends a link to the present address and to the new one. Both have to be opened. */
export async function changeEmail(input: unknown): Promise<ActionResult> {
  const { userId, email } = await getAccount();
  const next = emailSchema.safeParse(input);
  if (!next.success) return fail("invalid", next.error.issues[0].message);
  if (next.data === email) return fail("same", "That’s the email you have now.");
  if (!(await allow("passwordEmail", userId)) || !(await allow("emailsTo", next.data))) return fail("rate_limited", TOO_MANY);
  const supabase = await createSessionClient();
  const { error } = await supabase.auth.updateUser({ email: next.data });
  // Says nothing about an address that already has an account.
  if (error && error.code !== "email_exists") {
    if (error.code === "email_address_invalid") return fail("invalid", "That doesn't look like an email address.");
    log("warn", "account.change_email", { code: errorName(error) });
    return fail("unavailable", SOMETHING_BROKE);
  }
  return ok();
}

export async function signOutEverywhereElse(): Promise<ActionResult> {
  await getAccount();
  const { error } = await (await createSessionClient()).auth.signOut({ scope: "others" });
  if (error) {
    log("warn", "account.sign_out_others", { code: errorName(error) });
    return fail("unavailable", SOMETHING_BROKE);
  }
  return ok();
}

const deleteSchema = z.object({ confirm: z.string().max(60), password: z.string().max(200).optional() });

/**
 * Deletes the account. Pictures go first, because the database can't reach
 * them. Deleting the user then removes every row that belongs to it: page,
 * journeys, Reels, Instagram token, visits.
 */
export async function deleteAccount(input: unknown): Promise<ActionResult> {
  const { userId, email, username } = await getAccount();
  const parsed = deleteSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", SOMETHING_BROKE);
  const { confirm, password } = parsed.data;
  if (confirm.trim().toLowerCase() !== (username ?? "delete")) return fail("confirm", "That doesn’t match your address.", "confirm");
  const supabase = await createSessionClient();
  if (await hasPassword(supabase)) {
    const checked = await isPassword(userId, email, password ?? "");
    if (!checked.ok) return checked;
  }
  try {
    await removeAllPictures(userId);
    const { error } = await createAdminClient().auth.admin.deleteUser(userId);
    if (error) throw error;
  } catch (error) {
    log("error", "account.delete_failed", { code: errorName(error) });
    return fail("unavailable", "Orbit couldn’t finish deleting your account. Nothing is lost by trying again.");
  }
  log("info", "account.deleted", {});
  updatePage(username);
  // The user is gone already. This clears the cookies.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login?done=deleted");
}

"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isGoogleEnabled } from "@/config/env";
import { appUrl } from "@/config/site";
import { countableSource, rememberSource } from "@/features/growth/attribution";
import { withSource } from "@/features/growth/link";
import { errorName, log } from "@/lib/log";
import { fail, ok, SOMETHING_BROKE, type ActionResult } from "@/lib/result";
import { safeNextPath } from "@/lib/security/redirects";
import { allow, allowByIp, allowForEmail, TOO_MANY } from "@/lib/security/request";
import { createAdminClient } from "@/lib/supabase/admin";
import { createSessionClient } from "@/lib/supabase/server";
import { emailSchema, newPasswordSchema, signInSchema, signUpSchema } from "./schemas";
import { askedHere, clearReset, readReset, rememberAsked } from "./email-links";

function invalid(error: z.ZodError) {
  const issue = error.issues[0];
  return fail("invalid", issue?.message ?? "Check what you entered.", issue?.path.join("."));
}

export async function signUp(input: unknown): Promise<ActionResult> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { username, email, password } = parsed.data;
  if (!(await allowByIp("signUp")) || !(await allow("emailsTo", email))) return fail("rate_limited", TOO_MANY);

  const { data: status, error: statusError } = await createAdminClient().rpc("prepare_sign_up", {
    p_email: email,
    p_username: username,
  });
  if (statusError) {
    log("error", "auth.prepare_sign_up", { code: statusError.code });
    return fail("unavailable", SOMETHING_BROKE);
  }
  if (status !== "free") {
    return fail("username", `That address is taken. Try ${username.slice(0, 18)}-makes.`, "username");
  }

  const source = await countableSource(parsed.data.source);
  const supabase = await createSessionClient();
  const attempt = randomUUID();
  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { username, attempt } } });
  if (error) {
    if (error.code === "weak_password") {
      return fail("password", "That password is too easy to guess. Try a longer one.", "password");
    }
    log("warn", "auth.sign_up", { code: errorName(error) });
    return fail("unavailable", SOMETHING_BROKE);
  }
  // If someone else signed up with this email in the same instant, this is
  // their account. The link then asks for a password instead of signing in.
  const ours = data.user?.user_metadata.attempt === attempt;
  await rememberAsked({ signUp: ours && data.user ? data.user.id : randomUUID() });
  if (ours && data.user) await rememberSource(data.user.id, source);
  // Supabase answers the same way when the email already has an account, and
  // so does Orbit: this screen must not reveal who is signed up.
  return ok();
}

export async function resendConfirmation(input: unknown): Promise<ActionResult> {
  const email = emailSchema.safeParse(input);
  if (!email.success) return invalid(email.error);
  if (!(await allowForEmail("passwordEmail", email.data))) return fail("rate_limited", TOO_MANY);
  const supabase = await createSessionClient();
  const { error } = await supabase.auth.resend({ type: "signup", email: email.data });
  if (error) log("warn", "auth.resend", { code: errorName(error) });
  return ok();
}

export async function signIn(input: unknown): Promise<ActionResult> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { email, password, next } = parsed.data;
  if (!(await allowForEmail("signIn", email))) return fail("rate_limited", TOO_MANY);

  const supabase = await createSessionClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === "email_not_confirmed") {
      return fail("unconfirmed", "Confirm your email first. We can send the link again.");
    }
    if (error.code === "invalid_credentials") {
      return fail("credentials", "That email and password don't match. Check both, or reset your password.");
    }
    log("warn", "auth.sign_in", { code: errorName(error) });
    return fail("unavailable", SOMETHING_BROKE);
  }
  redirect(safeNextPath(next));
}

/**
 * Google sends people back to the callback address, so where they came from
 * rides along in it. Nothing has to be kept on their device for that.
 */
export async function signInWithGoogle(next?: string, source?: unknown): Promise<ActionResult> {
  if (!isGoogleEnabled()) return fail("unavailable", "Google sign-in isn't set up yet.");
  const supabase = await createSessionClient();
  const callback = new URL(appUrl(withSource("/auth/callback", await countableSource(source))));
  callback.searchParams.set("next", safeNextPath(next));
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callback.toString() },
  });
  if (error || !data.url) {
    log("warn", "auth.google", { code: errorName(error) });
    return fail("unavailable", SOMETHING_BROKE);
  }
  redirect(data.url);
}

export async function requestPasswordReset(input: unknown): Promise<ActionResult> {
  const email = emailSchema.safeParse(input);
  if (!email.success) return invalid(email.error);
  if (!(await allowForEmail("passwordEmail", email.data))) return fail("rate_limited", TOO_MANY);
  const supabase = await createSessionClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email.data);
  if (error) log("warn", "auth.reset_request", { code: errorName(error) });
  await rememberAsked({ reset: email.data });
  // The same answer whether or not the email has an account.
  return ok();
}

/** Finishes a password reset. Only works right after opening a reset link. */
export async function setNewPassword(input: unknown): Promise<ActionResult> {
  const password = newPasswordSchema.safeParse(input);
  if (!password.success) return invalid(password.error);
  const reset = await readReset();
  if (!reset) return fail("expired", "That link has expired. Ask for a new one and try again.");
  // Setting it this way also ends every session the account had.
  const { error } = await createAdminClient().auth.admin.updateUserById(reset.userId, { password: password.data });
  if (error) {
    if (error.code === "weak_password") {
      return fail("password", "That password is too easy to guess. Try a longer one.");
    }
    log("warn", "auth.set_password", { code: errorName(error) });
    return fail("unavailable", SOMETHING_BROKE);
  }
  const asked = await askedHere({ reset: reset.email });
  await clearReset();
  if (asked) {
    const supabase = await createSessionClient();
    const signedIn = await supabase.auth.signInWithPassword({ email: reset.email, password: password.data });
    if (!signedIn.error) redirect("/dashboard");
  }
  redirect("/login?done=password");
}

export async function signOut(): Promise<void> {
  const supabase = await createSessionClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}

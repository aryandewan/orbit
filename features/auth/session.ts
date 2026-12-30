import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createSessionClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

export type SessionUser = { id: string; email: string };
export type Account = {
  userId: string;
  email: string;
  username: string | null;
  onboardingStep: OnboardingStep;
  onboarded: boolean;
};
export type OnboardingStep = "address" | "start" | "identity" | "links" | "look" | "done";

/** The signed-in person, or null. The token's signature is checked every time. */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createSessionClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  return { id: claims.sub, email: typeof claims.email === "string" ? claims.email : "" };
});

/**
 * Asks Supabase whether the session still exists. The check above trusts a
 * token until it runs out, which is too long for taking data out of Orbit or
 * for the Instagram connection. Changes made through the database are covered
 * by private.require_user().
 */
export async function getLiveUser(): Promise<SessionUser | null> {
  const { data, error } = await (await createSessionClient()).auth.getUser();
  return error || !data.user ? null : { id: data.user.id, email: data.user.email ?? "" };
}

/** For pages. Sends signed-out people to the login screen. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}

export const getAccount = cache(async (): Promise<Account> => {
  const user = await requireUser();
  const supabase = await createSessionClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("username, onboarding_step, onboarding_completed_at")
    .eq("id", user.id)
    .maybeSingle<Pick<Tables<"profiles">, "username" | "onboarding_step" | "onboarding_completed_at">>();
  if (error) throw new Error("Could not load the account", { cause: error });
  // A valid token for a deleted account: treat it as signed out.
  if (!data) redirect("/login?gone=1");
  return {
    userId: user.id,
    email: user.email,
    username: data.username,
    onboardingStep: data.onboarding_step as OnboardingStep,
    onboarded: data.onboarding_completed_at !== null,
  };
});

/** For dashboard pages: signed in, with setup finished. */
export async function requireCreator(): Promise<Account & { username: string }> {
  const account = await getAccount();
  if (!account.onboarded || !account.username) redirect("/onboarding");
  return { ...account, username: account.username };
}

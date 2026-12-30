import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { env } from "@/config/env";
import { errorName, log } from "@/lib/log";
import { decryptSecret, encryptSecret } from "@/lib/security/crypto";
import type { createAdminClient } from "@/lib/supabase/admin";
import { sealToken } from "./credentials";
import { GraphError } from "./errors";
import type { AccessToken, GraphClient, InstagramAccount } from "./graph";

type Admin = ReturnType<typeof createAdminClient>;
type Deps = { admin: Admin; graph: GraphClient };

/** Every way a connection attempt can end. Each has its own screen. */
export const connectResults = [
  "linked",
  "choose",
  "cancelled",
  "no_account",
  "permission",
  "taken",
  "expired",
  "down",
  "failed",
  "unconfigured",
] as const;
export type ConnectResult = (typeof connectResults)[number];

type Outcome = { result: "linked"; accountId: string; jobId: string | null } | { result: Exclude<ConnectResult, "linked"> };

const pendingContext = (profileId: string) => `instagram-pending:${profileId}`;
const pendingAccounts = z.array(z.object({ id: z.string(), username: z.string() }));

function outcomeFor(error: unknown): Outcome {
  if (error instanceof GraphError) {
    log("warn", "instagram.connect_failed", { kind: error.kind, code: error.code });
    if (error.kind === "permission") return { result: "permission" };
    if (error.kind === "transient" || error.kind === "rate_limited") return { result: "down" };
    return { result: "failed" };
  }
  log("error", "instagram.connect_failed", { kind: "internal", code: errorName(error) });
  return { result: "failed" };
}

/** Turns the code from Meta's redirect into a connected account. */
export async function completeConnection(deps: Deps, profileId: string, code: string): Promise<Outcome> {
  const { admin, graph } = deps;
  try {
    const token = await graph.exchangeCode(code);
    const [identity, accounts] = await Promise.all([graph.identity(token.value), graph.accounts(token.value)]);
    // Personal accounts and accounts that weren't ticked don't show up here.
    if (accounts.length === 0) return { result: "no_account" };
    if (accounts.length === 1) return await attach(deps, profileId, accounts[0], token, identity);

    const key = env("encryption").INTEGRATION_ENCRYPTION_KEY;
    const { error } = await admin.from("instagram_pending_connections").upsert({
      profile_id: profileId,
      token_ciphertext: encryptSecret(token.value, pendingContext(profileId), key),
      token_expires_at: token.expiresAt?.toISOString() ?? null,
      provider_subject_id: identity.subjectId,
      provider_business_id: identity.businessId,
      accounts: accounts.map(({ id, username }) => ({ id, username })),
      expires_at: new Date(Date.now() + 15 * 60_000).toISOString(),
    });
    if (error) throw Object.assign(new Error("Could not hold the connection"), { code: error.code });
    return { result: "choose" };
  } catch (error) {
    return outcomeFor(error);
  }
}

/** The accounts waiting for a choice, without anything secret. */
export async function listPendingAccounts(admin: Admin, profileId: string): Promise<InstagramAccount[]> {
  const { data } = await admin
    .from("instagram_pending_connections")
    .select("accounts")
    .eq("profile_id", profileId)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  return pendingAccounts.safeParse(data?.accounts).data ?? [];
}

export async function choosePendingAccount(deps: Deps, profileId: string, providerAccountId: string): Promise<Outcome> {
  const { admin } = deps;
  const { data: pending } = await admin
    .from("instagram_pending_connections")
    .select("*")
    .eq("profile_id", profileId)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  const account = pendingAccounts.safeParse(pending?.accounts).data?.find((item) => item.id === providerAccountId);
  if (!pending || !account) return { result: "expired" };
  try {
    const key = env("encryption").INTEGRATION_ENCRYPTION_KEY;
    const outcome = await attach(
      deps,
      profileId,
      account,
      {
        value: decryptSecret(pending.token_ciphertext, pendingContext(profileId), key),
        expiresAt: pending.token_expires_at ? new Date(pending.token_expires_at) : null,
      },
      { subjectId: pending.provider_subject_id, businessId: pending.provider_business_id },
    );
    if (outcome.result === "linked") {
      await admin.from("instagram_pending_connections").delete().eq("profile_id", profileId);
    }
    return outcome;
  } catch (error) {
    return outcomeFor(error);
  }
}

async function attach(
  { admin, graph }: Deps,
  profileId: string,
  account: InstagramAccount,
  token: AccessToken,
  identity: { subjectId: string | null; businessId: string | null },
): Promise<Outcome> {
  // One small read proves that Reels are really reachable before saying so.
  await graph.mediaPage(token.value, account.id, null, 1);

  const { data: existing } = await admin
    .from("connected_accounts")
    .select("id")
    .eq("profile_id", profileId)
    .eq("provider", "instagram")
    .eq("provider_account_id", account.id)
    .maybeSingle();
  const accountId = existing?.id ?? randomUUID();

  const { error } = await admin.rpc("connect_instagram_account", {
    p_profile_id: profileId,
    p_provider_account_id: account.id,
    p_username: account.username,
    p_subject_id: identity.subjectId as string,
    p_business_id: identity.businessId as string,
    p_token_ciphertext: sealToken(token.value, accountId),
    p_token_expires_at: (token.expiresAt?.toISOString() ?? null) as string,
    p_login_config_id: env("meta").META_LOGIN_CONFIG_ID,
    p_account_id: accountId,
  });
  if (error) {
    if (error.message.includes("account_in_use")) return { result: "taken" };
    throw Object.assign(new Error("Could not save the connection"), { code: error.code });
  }

  const { data: jobId } = await admin.rpc("enqueue_sync_job", {
    p_account_id: accountId,
    p_kind: "full",
    p_trigger: "connect",
  });
  log("info", "instagram.connected", { account: accountId });
  return { result: "linked", accountId, jobId };
}

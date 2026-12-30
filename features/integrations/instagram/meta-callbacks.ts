import "server-only";
import { env, isConfigured } from "@/config/env";
import { log } from "@/lib/log";
import { randomToken } from "@/lib/security/crypto";
import type { createAdminClient } from "@/lib/supabase/admin";
import { readSignedRequest } from "./signed-request";

type Admin = ReturnType<typeof createAdminClient>;

/** Reads Meta's form post. Returns null for anything Meta didn't sign. */
export async function readMetaCallback(request: Request): Promise<{ userId: string } | null> {
  if (!isConfigured("meta")) return null;
  if (Number(request.headers.get("content-length") ?? 0) > 16_384) return null;
  const form = await request.formData().catch(() => null);
  return readSignedRequest(form?.get("signed_request"), env("meta").META_APP_SECRET);
}

/** Drops a token that was still waiting for a choice of account. */
async function forgetPending(admin: Admin, metaUserId: string): Promise<number> {
  const { data, error } = await admin.rpc("forget_pending_for_meta_user", { p_meta_id: metaUserId });
  if (error) throw Object.assign(new Error("Could not forget a pending login"), { code: error.code });
  return data;
}

/** The creator removed Orbit on Meta's side: stop, and forget the token. */
export async function deauthorizeMetaUser(admin: Admin, metaUserId: string): Promise<number> {
  await forgetPending(admin, metaUserId);
  const { data: accounts, error } = await admin.rpc("find_accounts_for_meta_user", { p_meta_id: metaUserId });
  if (error) throw Object.assign(new Error("Lookup failed"), { code: error.code });
  const ids = accounts.map((account) => account.account_id);
  if (ids.length > 0) {
    const steps = await Promise.all([
      admin.from("instagram_credentials").delete().in("connected_account_id", ids),
      admin
        .from("connected_accounts")
        .update({ status: "needs_reauth", last_error_code: "auth", next_sync_at: null })
        .in("id", ids)
        .eq("status", "active"),
      admin
        .from("sync_jobs")
        .update({ status: "cancelled", finished_at: new Date().toISOString() })
        .in("connected_account_id", ids)
        .in("status", ["queued", "running", "paused"]),
    ]);
    const failed = steps.find((step) => step.error);
    if (failed?.error) throw Object.assign(new Error("Deauthorize failed"), { code: failed.error.code });
  }
  log("info", "meta.deauthorized", { accounts: ids.length });
  return ids.length;
}

/** Erases everything that came from Meta, journeys included. */
export async function deleteMetaUserData(admin: Admin, metaUserId: string) {
  const pending = await forgetPending(admin, metaUserId);
  const { data: accounts, error } = await admin.rpc("find_accounts_for_meta_user", { p_meta_id: metaUserId });
  if (error) throw Object.assign(new Error("Lookup failed"), { code: error.code });
  for (const account of accounts) {
    const { error: failed } = await admin.rpc("disconnect_instagram_account", {
      p_account_id: account.account_id,
      p_profile_id: account.profile_id,
      p_delete_content: true,
    });
    if (failed) throw Object.assign(new Error("Deletion failed"), { code: failed.code });
  }
  const code = randomToken(18).replace(/[-_]/g, "0");
  const { error: recordError } = await admin.from("data_deletion_requests").insert({
    confirmation_code: code,
    status: accounts.length + pending > 0 ? "completed" : "nothing_found",
  });
  if (recordError) throw Object.assign(new Error("Could not record the request"), { code: recordError.code });
  log("info", "meta.data_deleted", { accounts: accounts.length });
  return { code, profileIds: [...new Set(accounts.map((account) => account.profile_id))] };
}

import { randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { sealToken } from "@/features/integrations/instagram/credentials";
import type { Database } from "@/types/database";

const url = () => process.env.NEXT_PUBLIC_SUPABASE_URL as string;
const options = { auth: { persistSession: false, autoRefreshToken: false } };

export const admin = () => createClient<Database>(url(), process.env.SUPABASE_SECRET_KEY as string, options);
export const visitor = () =>
  createClient<Database>(url(), process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string, options);

export type TestUser = {
  id: string;
  username: string;
  email: string;
  password: string;
  db: ReturnType<typeof visitor>;
};

/** A confirmed user with an address, signed in through the real auth server. */
export async function createUser(prefix = "test"): Promise<TestUser> {
  const username = `${prefix}-${randomBytes(4).toString("hex")}`;
  const email = `${username}@example.com`;
  const password = randomBytes(12).toString("hex");
  const { data, error } = await admin().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { username },
  });
  if (error) throw error;
  const db = visitor();
  const signedIn = await db.auth.signInWithPassword({ email, password });
  if (signedIn.error) throw signedIn.error;
  return { id: data.user.id, username, email, password, db };
}

export async function deleteUsers(...users: Array<TestUser | undefined>) {
  await Promise.all(users.map((user) => user && admin().auth.admin.deleteUser(user.id)));
}

let sequence = 0;
export const TEST_TOKEN = "test-token-not-a-real-credential";

export async function connectAccount(user: TestUser, providerAccountId?: string) {
  sequence += 1;
  const provider = providerAccountId ?? `9${Date.now()}${sequence}${Math.floor(Math.random() * 1e6)}`;
  const accountId = randomUUID();
  const { data, error } = await admin().rpc("connect_instagram_account", {
    p_profile_id: user.id,
    p_provider_account_id: provider,
    p_username: `ig.${user.username}`,
    p_subject_id: `s${provider}`,
    p_business_id: `b${provider}`,
    p_token_ciphertext: sealToken(TEST_TOKEN, accountId),
    p_token_expires_at: null as unknown as string,
    p_login_config_id: "1",
    p_account_id: accountId,
  });
  if (error) throw error;
  return { accountId: data as string, provider };
}

export async function publish(user: TestUser, widgets: object[] = []) {
  const { data: draft } = await admin().from("profile_drafts").select("revision").eq("profile_id", user.id).single();
  const saved = await user.db.rpc("save_profile_draft", {
    p_expected_revision: draft!.revision,
    p_display_name: "Test Person",
    p_bio: "",
    p_avatar_path: null as unknown as string,
    p_appearance: { look: "plain" },
    p_widgets: widgets as never,
  });
  if (saved.error) throw saved.error;
  const live = await user.db.rpc("publish_profile", { p_expected_revision: saved.data });
  if (live.error) throw live.error;
  return saved.data;
}

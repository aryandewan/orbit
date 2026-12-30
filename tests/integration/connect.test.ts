import { createHmac } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { choosePendingAccount, completeConnection, listPendingAccounts } from "@/features/integrations/instagram/connect";
import { openToken } from "@/features/integrations/instagram/credentials";
import { createGraphClient } from "@/features/integrations/instagram/graph";
import { deauthorizeMetaUser, deleteMetaUserData, readMetaCallback } from "@/features/integrations/instagram/meta-callbacks";
import { admin, createUser, deleteUsers, type TestUser } from "../support/db";
import { graphConfig, metaError, post } from "../support/fake-meta";

const db = admin();
let a: TestUser, b: TestUser;
const stamp = String(Date.now());
const SECRET = "test-app-secret-value";

beforeAll(async () => {
  vi.stubEnv("META_APP_ID", "1000");
  vi.stubEnv("META_APP_SECRET", SECRET);
  vi.stubEnv("META_LOGIN_CONFIG_ID", "2000");
  vi.stubEnv("META_REDIRECT_URI", graphConfig.redirectUri);
  [a, b] = await Promise.all([createUser("conn-a"), createUser("conn-b")]);
});
afterAll(() => deleteUsers(a, b));

function meta(accounts: { id: string; username: string }[], answers: { media?: () => Response; token?: () => Response } = {}) {
  const calls: URL[] = [];
  const json = (body: unknown) => new Response(JSON.stringify(body));
  const graph = createGraphClient(graphConfig, (async (input: URL) => {
    calls.push(input);
    if (input.pathname.endsWith("/oauth/access_token")) return answers.token?.() ?? json({ access_token: `token-${stamp}-long`, token_type: "bearer" });
    if (input.pathname.endsWith("/me")) return json({ id: `subject-${stamp}`, client_business_id: `biz-${stamp}` });
    if (input.pathname.endsWith("/assigned_instagram_accounts")) return json({ data: accounts });
    return answers.media?.() ?? json({ data: [post(0, "x")] });
  }) as typeof fetch);
  return { graph, calls };
}
const one = [{ id: `71${stamp}`, username: "sample.one" }];
const two = [...one, { id: `72${stamp}`, username: "sample.two" }];

describe("connecting", () => {
  it("exchanges the code on the server, stores the token encrypted and queues an import", async () => {
    const { graph, calls } = meta(one);
    const outcome = await completeConnection({ admin: db, graph }, a.id, "the-code");
    expect(outcome.result).toBe("linked");
    expect(calls[0].searchParams.get("code")).toBe("the-code");
    expect(calls.every((url) => !/message|conversation|comment|insight/.test(url.href))).toBe(true);
    if (outcome.result !== "linked") return;
    const { data } = await db.from("instagram_credentials").select("*").eq("connected_account_id", outcome.accountId).single();
    expect(data!.token_ciphertext).not.toContain(stamp);
    expect(openToken(data!.token_ciphertext, outcome.accountId)).toBe(`token-${stamp}-long`);
    expect(outcome.jobId).toBeTruthy();
  });
  it("keeps the same account, and its Reels, when reconnecting", async () => {
    const before = await db.from("connected_accounts").select("id").eq("profile_id", a.id).single();
    await db.from("connected_accounts").update({ status: "needs_reauth" }).eq("id", before.data!.id);
    const outcome = await completeConnection({ admin: db, graph: meta(one).graph }, a.id, "again");
    expect(outcome).toMatchObject({ result: "linked", accountId: before.data!.id });
    expect((await db.from("connected_accounts").select("status").eq("id", before.data!.id).single()).data!.status).toBe("active");
  });
  it("won't share one Instagram account between two pages", async () => {
    expect(await completeConnection({ admin: db, graph: meta(one).graph }, b.id, "c")).toEqual({ result: "taken" });
    expect((await db.from("connected_accounts").select("id").eq("profile_id", b.id)).data).toEqual([]);
  });
  it("lets the creator choose when several accounts were shared", async () => {
    const { graph } = meta([{ id: `73${stamp}`, username: "x.one" }, { id: `74${stamp}`, username: "x.two" }]);
    expect(await completeConnection({ admin: db, graph }, b.id, "c")).toEqual({ result: "choose" });
    expect((await listPendingAccounts(db, b.id)).map((x) => x.username)).toEqual(["x.one", "x.two"]);
    expect(await choosePendingAccount({ admin: db, graph }, b.id, two[0].id)).toEqual({ result: "expired" });
    expect((await choosePendingAccount({ admin: db, graph }, b.id, `74${stamp}`)).result).toBe("linked");
    expect(await listPendingAccounts(db, b.id)).toEqual([]);
  });
  it.each([
    ["no account was shared", meta([]).graph, "no_account"],
    ["Reels weren't allowed", meta(one, { media: () => metaError(10, 403) }).graph, "permission"],
    ["Meta is down", meta(one, { token: () => metaError(2, 503) }).graph, "down"],
    ["the code was already used", meta(one, { token: () => metaError(100) }).graph, "failed"],
  ])("explains when %s", async (_name, graph, result) => {
    expect((await completeConnection({ admin: db, graph }, a.id, "c")).result).toBe(result);
  });
});

describe("when Meta says someone left", () => {
  const request = (payload: object, secret = SECRET) => {
    const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const form = new FormData();
    form.set("signed_request", `${createHmac("sha256", secret).update(body).digest("base64url")}.${body}`);
    return new Request("http://localhost/x", { method: "POST", body: form });
  };
  const payload = { algorithm: "HMAC-SHA256", user_id: `71${stamp}` };

  it("believes only signed requests", async () => {
    expect(await readMetaCallback(request(payload))).toEqual({ userId: `71${stamp}` });
    expect(await readMetaCallback(request(payload, "wrong"))).toBeNull();
  });
  it("forgets the token but keeps the page when access is removed", async () => {
    expect(await deauthorizeMetaUser(db, `71${stamp}`)).toBe(1);
    const { data } = await db.from("connected_accounts").select("status, instagram_credentials(token_ciphertext)").eq("profile_id", a.id).single();
    expect(data).toEqual({ status: "needs_reauth", instagram_credentials: null });
  });
  it("erases everything from Instagram when asked to, and gives a code", async () => {
    const { code, profileIds } = await deleteMetaUserData(db, `71${stamp}`);
    expect(code).toMatch(/^[A-Za-z0-9]{20,}$/);
    expect(profileIds).toEqual([a.id]);
    expect((await db.from("connected_accounts").select("id").eq("profile_id", a.id)).data).toEqual([]);
    expect((await db.from("data_deletion_requests").select("status").eq("confirmation_code", code).single()).data!.status).toBe("completed");
  });
  it("forgets a login that never got as far as choosing an account", async () => {
    const pending = async () => (await db.from("instagram_pending_connections").select("profile_id").eq("profile_id", b.id)).data?.length;
    const begin = () => completeConnection({ admin: db, graph: meta([{ id: `75${stamp}`, username: "x.three" }, { id: `76${stamp}`, username: "x.four" }]).graph }, b.id, "c");
    await begin();
    expect(await pending()).toBe(1);
    const { code } = await deleteMetaUserData(db, `75${stamp}`);
    expect(await pending()).toBe(0);
    expect((await db.from("data_deletion_requests").select("status").eq("confirmation_code", code).single()).data!.status).toBe("completed");

    await begin();
    const account = await db.from("connected_accounts").select("id").eq("profile_id", b.id).single();
    await db.rpc("disconnect_instagram_account", { p_account_id: account.data!.id, p_profile_id: b.id, p_delete_content: false });
    expect(await pending()).toBe(0);
  });
  it("answers politely about someone it has never met", async () => {
    const { code } = await deleteMetaUserData(db, "424242");
    expect((await db.from("data_deletion_requests").select("status").eq("confirmation_code", code).single()).data!.status).toBe("nothing_found");
  });
});

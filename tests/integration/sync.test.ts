import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runSyncJob } from "@/features/integrations/instagram/sync";
import { admin, connectAccount, createUser, deleteUsers, TEST_TOKEN, type TestUser } from "../support/db";
import { fakeMeta, metaError, post } from "../support/fake-meta";

const db = admin();
const users: TestUser[] = [];
afterAll(() => deleteUsers(...users));

async function setup(media: ReturnType<typeof post>[]) {
  const user = await createUser("sync");
  users.push(user);
  const { accountId, provider } = await connectAccount(user);
  const meta = fakeMeta(provider, media);
  const enqueue = async (kind: "full" | "incremental" = "full") =>
    (await db.rpc("enqueue_sync_job", { p_account_id: accountId, p_kind: kind, p_trigger: "manual" })).data as string;
  const run = async (kind: "full" | "incremental" = "full", options = {}) =>
    runSyncJob({ admin: db, graph: meta.graph, ...options }, await enqueue(kind));
  const reels = async () =>
    (await db.from("media_items").select("*").eq("connected_account_id", accountId).order("published_at")).data ?? [];
  const account = async () => (await db.from("connected_accounts").select("*").eq("id", accountId).single()).data!;
  const job = async (id: string) => (await db.from("sync_jobs").select("*").eq("id", id).single()).data!;
  return { user, accountId, meta, enqueue, run, reels, account, job };
}

describe("importing", () => {
  it("reads every page and keeps only Reels", async () => {
    const reels = Array.from({ length: 60 }, (_, i) => post(i, `clip ${i}`));
    const other = [
      post(3, "a photo", { media_type: "IMAGE", media_product_type: "FEED" }),
      post(4, "a carousel", { media_type: "CAROUSEL_ALBUM", media_product_type: "FEED" }),
      post(5, "a feed video", { media_type: "VIDEO", media_product_type: "FEED" }),
      post(6, "a story", { media_type: "VIDEO", media_product_type: "STORY" }),
    ];
    const s = await setup([...reels, ...other]);
    const result = await s.run();
    expect(result?.status).toBe("succeeded");
    expect(s.meta.requests).toHaveLength(3);
    const saved = await s.reels();
    expect(saved).toHaveLength(60);
    expect(new Set(saved.map((r) => r.media_product_type))).toEqual(new Set(["REELS"]));
  });

  it("sends the token in a header with proof, and never in the address", async () => {
    const s = await setup([post(0, "x")]);
    await s.run();
    expect(s.meta.authorization).toEqual([`Bearer ${TEST_TOKEN}`]);
    expect(s.meta.requests[0].href).not.toContain(TEST_TOKEN);
    expect(s.meta.requests[0].searchParams.get("appsecret_proof")).toMatch(/^[0-9a-f]{64}$/);
    expect(s.meta.requests[0].searchParams.get("fields")).toBe(
      "id,caption,media_type,media_product_type,thumbnail_url,permalink,timestamp",
    );
  });

  it("copes with missing captions, missing covers and broken items", async () => {
    const s = await setup([
      post(0, undefined, { thumbnail_url: undefined }),
      post(1, "ok"),
      { ...post(2, "bad link"), permalink: "javascript:alert(1)" },
      { ...post(3, "bad date"), timestamp: "yesterday" },
      { ...post(4, "odd cover"), thumbnail_url: "https://evil.example/x.jpg" },
    ]);
    expect((await s.run())?.status).toBe("succeeded");
    const saved = await s.reels();
    expect(saved.map((r) => r.caption)).toEqual([null, "ok", "odd cover"]);
    expect(saved.map((r) => Boolean(r.thumbnail_url))).toEqual([false, true, false]);
  });

  it("gives the same result when it runs twice", async () => {
    const s = await setup([post(0, "one"), post(1, "two")]);
    await s.run();
    const before = await s.reels();
    await s.run();
    const after = await s.reels();
    expect(after.map((r) => [r.id, r.caption])).toEqual(before.map((r) => [r.id, r.caption]));
  });

  it("refuses to guess when Meta leaves out the product type", async () => {
    const s = await setup([post(0, "one", { media_product_type: undefined })]);
    expect((await s.run())?.status).toBe("failed");
    expect(await s.reels()).toHaveLength(0);
  });
});

describe("staying up to date", () => {
  it("reads only the newest page when nothing older changed", async () => {
    const media = Array.from({ length: 80 }, (_, i) => post(i, `clip ${i}`));
    const s = await setup(media);
    await s.run();
    s.meta.requests.length = 0;
    s.meta.media = [...media, post(200, "brand new")];
    await s.run("incremental");
    expect(s.meta.requests).toHaveLength(1);
    expect(await s.reels()).toHaveLength(81);
  });

  it("follows edited captions and refreshes covers", async () => {
    const original = post(0, "Day 1 typo");
    const s = await setup([original]);
    await s.run();
    s.meta.media = [{ ...original, caption: "Day 1 fixed #new", thumbnail_url: "https://scontent.cdninstagram.com/v/fresh.jpg" }];
    await s.run();
    const [saved] = await s.reels();
    expect(saved).toMatchObject({ caption: "Day 1 fixed #new", hashtags: ["new"] });
    expect(saved.thumbnail_url).toContain("fresh");
  });

  it("marks deleted Reels after a full pass, never after a partial one", async () => {
    const keep = post(1, "stay"), gone = post(0, "go");
    const s = await setup([keep, gone]);
    await s.run();
    s.meta.media = [keep];
    await s.run("incremental");
    expect((await s.reels()).map((r) => r.import_status)).toEqual(["imported", "imported"]);
    await s.run("full");
    expect((await s.reels()).map((r) => [r.caption, r.import_status])).toEqual([["go", "unavailable"], ["stay", "imported"]]);
    s.meta.media = [keep, gone];
    await s.run("full");
    expect((await s.reels()).map((r) => r.import_status)).toEqual(["imported", "imported"]);
  });
});

describe("when things go wrong", () => {
  it("runs one sync at a time per account", async () => {
    const s = await setup([post(0, "x")]);
    const [a, b] = await Promise.all([s.enqueue(), s.enqueue()]);
    expect(a).toBe(b);
    const results = await Promise.all([1, 2, 3].map(() => runSyncJob({ admin: db, graph: s.meta.graph }, a)));
    expect(results.filter(Boolean)).toHaveLength(1);
  });

  it("resumes from the saved cursor when time runs out", async () => {
    const s = await setup(Array.from({ length: 60 }, (_, i) => post(i, `clip ${i}`)));
    const id = await s.enqueue();
    let clock = 0;
    const now = () => Date.now() + (clock += 1) * 10_000;
    const first = await runSyncJob({ admin: db, graph: s.meta.graph, now, budgetMs: 15_000 }, id);
    expect(first?.status).toBe("queued");
    expect((await s.job(id)).page_cursor).toBe("c25");
    const second = await runSyncJob({ admin: db, graph: s.meta.graph }, id);
    expect(second?.status).toBe("succeeded");
    expect(await s.reels()).toHaveLength(60);
    expect(s.meta.requests.map((r) => r.searchParams.get("after"))).toEqual([null, "c25", "c50"]);
  });

  it("pauses on a rate limit and keeps what it had", async () => {
    const s = await setup(Array.from({ length: 60 }, (_, i) => post(i, `clip ${i}`)));
    s.meta.headers = { "x-business-use-case-usage": JSON.stringify({ "1": [{ type: "instagram", call_count: 100, total_time: 1, total_cputime: 1, estimated_time_to_regain_access: 20 }] }) };
    const id = await s.enqueue();
    const result = await runSyncJob({ admin: db, graph: s.meta.graph }, id);
    expect(result?.status).toBe("paused");
    const job = await s.job(id);
    expect(job.page_cursor).toBe("c25");
    expect(Date.parse(job.run_after) - Date.now()).toBeGreaterThan(18 * 60_000);
    expect(await s.reels()).toHaveLength(25);
    expect((await s.account()).status).toBe("active");
    // Not yet: the wait has to pass first.
    expect(await runSyncJob({ admin: db, graph: s.meta.graph }, id)).toBeNull();
  });

  it("asks for a reconnect and destroys the token when access is revoked", async () => {
    const s = await setup([post(0, "x")]);
    s.meta.fail = () => metaError(190, 400, 458);
    expect((await s.run())?.status).toBe("failed");
    expect(await s.account()).toMatchObject({ status: "needs_reauth", last_error_code: "auth", next_sync_at: null });
    const { data } = await db.from("instagram_credentials").select("*").eq("connected_account_id", s.accountId);
    expect(data).toEqual([]);
  });

  it("retries a wobble, then gives up without losing the account", async () => {
    const s = await setup([post(0, "x")]);
    s.meta.fail = () => metaError(2, 500);
    const id = await s.enqueue();
    const statuses: string[] = [];
    for (let i = 0; i < 5; i += 1) {
      await db.from("sync_jobs").update({ run_after: new Date(0).toISOString() }).eq("id", id);
      statuses.push((await runSyncJob({ admin: db, graph: s.meta.graph }, id))!.status);
    }
    expect(statuses).toEqual(["queued", "queued", "queued", "queued", "failed"]);
    expect(await s.account()).toMatchObject({ status: "active", last_error_code: "unavailable" });
  });

  it("stops writing the moment the account is disconnected", async () => {
    const s = await setup(Array.from({ length: 60 }, (_, i) => post(i, `clip ${i}`)));
    const id = await s.enqueue();
    const original = s.meta.graph.mediaPage;
    let calls = 0;
    s.meta.graph.mediaPage = async (...args) => {
      calls += 1;
      if (calls === 2) await db.rpc("disconnect_instagram_account", { p_account_id: s.accountId, p_profile_id: s.user.id, p_delete_content: false });
      return original(...args);
    };
    expect((await runSyncJob({ admin: db, graph: s.meta.graph }, id))?.status).toBe("lost");
    expect(await s.job(id)).toMatchObject({ status: "cancelled" });
    expect((await s.account()).status).toBe("disconnected");
  });
});

describe("scheduling", () => {
  let s: Awaited<ReturnType<typeof setup>>;
  beforeAll(async () => { s = await setup([post(0, "x")]); });
  const due = async () => {
    await db.rpc("enqueue_due_syncs", { p_full_after: "24:00:00", p_limit: 500 });
    return (await db.from("sync_jobs").select("kind").eq("connected_account_id", s.accountId).eq("status", "queued")).data;
  };
  it("starts with a full pass, then checks for new posts, then does a full pass again", async () => {
    expect(await due()).toEqual([{ kind: "full" }]);
    await s.run();
    expect(await due()).toEqual([]);
    await db.from("connected_accounts").update({ next_sync_at: new Date(0).toISOString() }).eq("id", s.accountId);
    expect(await due()).toEqual([{ kind: "incremental" }]);
    await s.run();
    await db.from("connected_accounts").update({ next_sync_at: new Date(0).toISOString(), last_full_sync_at: "2020-01-01" }).eq("id", s.accountId);
    expect(await due()).toEqual([{ kind: "full" }]);
    await s.run();
  });
  it("leaves accounts alone when syncing is off", async () => {
    await s.user.db.rpc("update_sync_preferences", { p_sync_enabled: false, p_auto_add_episodes: true, p_suggest_journeys: true });
    await db.from("connected_accounts").update({ next_sync_at: new Date(0).toISOString() }).eq("id", s.accountId);
    expect(await due()).toEqual([]);
  });
});

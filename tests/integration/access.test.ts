import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, connectAccount, createUser, deleteUsers, publish, visitor, type TestUser } from "../support/db";

const db = admin();
let owner: TestUser, stranger: TestUser;
let account: { accountId: string; provider: string };
let journeyId: string, mediaId: string, hiddenId: string, rejectedId: string;

const tables = [
  "profiles", "profile_settings", "profile_drafts", "widgets", "published_profiles", "connected_accounts",
  "instagram_credentials", "instagram_pending_connections", "media_items", "sync_jobs", "journeys", "journey_media",
  "journey_candidates", "journey_candidate_media", "analytics_events", "rate_limits", "content_reports",
  "data_deletion_requests", "reserved_usernames", "invite_events", "acquisitions",
] as const;

beforeAll(async () => {
  [owner, stranger] = await Promise.all([createUser("owner"), createUser("stranger")]);
  account = await connectAccount(owner);
  const media = await db.from("media_items").insert(
    ["shown", "hidden", "rejected"].map((name, i) => ({
      profile_id: owner.id, connected_account_id: account.accountId, provider_media_id: `${account.provider}${i}`,
      media_type: "VIDEO", media_product_type: "REELS", caption: name, permalink: `https://www.instagram.com/reel/${name}/`,
      published_at: `2026-01-0${i + 1}`, is_hidden: name === "hidden",
    })),
  ).select("id, caption");
  [mediaId, hiddenId, rejectedId] = ["shown", "hidden", "rejected"].map((name) => media.data!.find((m) => m.caption === name)!.id);
  const journey = await db.from("journeys").insert({
    profile_id: owner.id, connected_account_id: account.accountId, title: "Road", slug: "road", series_key: "road",
    signature: { version: 1, key: "road", words: ["road"], label: "Day", total: null, tags: [] },
  }).select("id").single();
  journeyId = journey.data!.id;
  await db.from("journey_media").insert([
    { journey_id: journeyId, media_id: mediaId, profile_id: owner.id, status: "included", decided_by: "engine", episode_label: "Day", episode_number: 1 },
    { journey_id: journeyId, media_id: hiddenId, profile_id: owner.id, status: "included", decided_by: "engine" },
    { journey_id: journeyId, media_id: rejectedId, profile_id: owner.id, status: "rejected", decided_by: "creator" },
  ]);
});
afterAll(() => deleteUsers(owner, stranger));

describe("tables", () => {
  it.each(tables)("visitors can't read %s", async (table) => {
    const { data, error } = await visitor().from(table).select("*").limit(1);
    expect(data).toBeNull();
    expect(error?.code).toBe("42501");
  });
  it("creators read only their own rows", async () => {
    for (const table of ["profiles", "profile_drafts", "connected_accounts", "media_items", "journeys", "journey_media"] as const) {
      const mine = await owner.db.from(table).select("*");
      expect(mine.data?.length, table).toBeGreaterThan(0);
    }
    for (const table of ["media_items", "journeys", "journey_media", "connected_accounts", "sync_jobs"] as const) {
      expect((await stranger.db.from(table).select("*")).data, table).toEqual([]);
    }
  });
  it("nobody signed in can read a token, even their own", async () => {
    expect((await owner.db.from("instagram_credentials").select("*")).error?.code).toBe("42501");
    expect((await owner.db.from("instagram_pending_connections").select("*")).error?.code).toBe("42501");
  });
  it("creators can't write to tables directly", async () => {
    const attempts = await Promise.all([
      owner.db.from("connected_accounts").update({ status: "active" }).eq("id", account.accountId),
      owner.db.from("journeys").update({ visibility: "public" }).eq("id", journeyId),
      owner.db.from("profiles").update({ username: "admin" }).eq("id", owner.id),
      owner.db.from("media_items").delete().eq("id", mediaId),
      owner.db.from("published_profiles").insert({ profile_id: owner.id, document: {}, draft_revision: 1 }),
    ]);
    expect(attempts.map((a) => a.error?.code)).toEqual(Array(5).fill("42501"));
  });
  it("server functions refuse visitors and creators", async () => {
    for (const client of [visitor(), owner.db]) {
      const calls = await Promise.all([
        client.rpc("claim_sync_job", { p_lease_seconds: 1 }),
        client.rpc("find_accounts_for_meta_user", { p_meta_id: account.provider }),
        client.rpc("disconnect_instagram_account", { p_account_id: account.accountId, p_profile_id: owner.id, p_delete_content: true }),
        client.rpc("consume_rate_limit", { p_key: "x", p_limit: 1, p_window_seconds: 1 }),
        client.rpc("record_acquisition", { p_profile_id: owner.id, p_from: stranger.username, p_via: "page", p_journey: "road" }),
        client.rpc("record_invite_event", { p_username: owner.username, p_kind: "invite_seen", p_via: "page", p_journey_id: journeyId, p_dedupe_key: "x" }),
        client.rpc("growth_report", { p_from: "2026-01-01", p_to: "2026-12-31" }),
      ]);
      expect(calls.map((c) => c.error?.code)).toEqual(Array(7).fill("42501"));
    }
  });
});

describe("acting on someone else's things", () => {
  it("is refused everywhere", async () => {
    const calls = await Promise.all([
      stranger.db.rpc("update_journey", { p_journey_id: journeyId, p_visibility: "public" }),
      stranger.db.rpc("delete_journey", { p_journey_id: journeyId }),
      stranger.db.rpc("decide_journey_media", { p_journey_id: journeyId, p_media_id: mediaId, p_status: "rejected" }),
      stranger.db.rpc("correct_episode_number", { p_journey_id: journeyId, p_media_id: mediaId, p_episode_number: 9 }),
      stranger.db.rpc("set_media_hidden", { p_media_id: mediaId, p_hidden: true }),
    ]);
    expect(calls.map((c) => c.error?.message)).toEqual(Array(5).fill("not_found"));
  });
  it("can't point a widget at another creator's journey", async () => {
    const { error } = await stranger.db.rpc("save_profile_draft", {
      p_expected_revision: 1, p_display_name: "S", p_bio: "", p_avatar_path: null as never, p_appearance: { look: "plain" },
      p_widgets: [{ id: randomUUID(), type: "journey", layout: { width: "full" }, isVisible: true, config: {}, journeyId }],
    });
    expect(error?.code).toBe("23503");
  });
  it("can't take over another creator's widget or picture folder", async () => {
    const id = randomUUID();
    const widget = { id, type: "text", layout: { width: "full" }, isVisible: true, config: { body: "mine" }, journeyId: null };
    await publish(owner, [widget]);
    const base = { p_expected_revision: 1, p_display_name: "S", p_bio: "", p_appearance: { look: "plain" } };
    const taken = await stranger.db.rpc("save_profile_draft", { ...base, p_avatar_path: null as never, p_widgets: [widget] });
    expect(taken.error?.message).toBe("widget_conflict");
    const avatar = await stranger.db.rpc("save_profile_draft", { ...base, p_avatar_path: `${owner.id}/a.webp`, p_widgets: [] });
    expect(avatar.error?.code).toBe("23514");
  });
});

describe("what visitors see", () => {
  const widget = () => ({ id: randomUUID(), type: "journey", layout: { width: "full" }, isVisible: true, config: { style: "strip" }, journeyId });
  type Seen = { title: string; episodes: { id: string; caption: string }[] };
  const page = async () =>
    (await visitor().rpc("get_public_profile", { p_username: owner.username })).data as unknown as { journeys: Seen[] };
  const journey = async (slug = "road") => (await visitor().rpc("get_public_journey", { p_username: owner.username, p_slug: slug })).data as unknown as Seen;

  it("only the published copy, never the draft or hidden blocks", async () => {
    const secret = { id: randomUUID(), type: "text", layout: { width: "full" }, isVisible: false, config: { body: "SECRET" }, journeyId: null };
    const revision = await publish(owner, [widget(), secret]);
    await owner.db.rpc("save_profile_draft", {
      p_expected_revision: revision, p_display_name: "UNPUBLISHED", p_bio: "", p_avatar_path: null as never, p_appearance: { look: "night" }, p_widgets: [widget()],
    });
    const seen = JSON.stringify(await page());
    expect(seen).toContain("Test Person");
    expect(seen).not.toContain("UNPUBLISHED");
    expect(seen).not.toContain("SECRET");
  });
  it("a private journey looks exactly like one that doesn't exist", async () => {
    expect(await journey()).toBeNull();
    expect(await journey("nope")).toBeNull();
    expect((await page()).journeys).toEqual([]);
    expect(JSON.stringify(await page())).not.toContain(journeyId);
  });
  it("a link-only journey opens by link and stays off the page", async () => {
    await owner.db.rpc("update_journey", { p_journey_id: journeyId, p_visibility: "link" });
    expect((await journey()).title).toBe("Road");
    expect((await page()).journeys).toEqual([]);
  });
  it("a public journey shows only confirmed, unhidden Reels", async () => {
    await owner.db.rpc("update_journey", { p_journey_id: journeyId, p_visibility: "public" });
    expect((await journey()).episodes.map((e) => e.caption)).toEqual(["shown"]);
    expect((await page()).journeys[0].episodes.map((e) => e.id)).toEqual([mediaId]);
    expect(JSON.stringify(await page())).not.toContain(account.accountId);
  });
  it("nothing at all once the page is taken down", async () => {
    await owner.db.rpc("set_profile_live", { p_live: false });
    expect(await page()).toBeNull();
    expect(await journey()).toBeNull();
    await owner.db.rpc("set_profile_live", { p_live: true });
  });
});

describe("addresses", () => {
  it("belong to one person", async () => {
    expect((await stranger.db.rpc("claim_username", { p_username: owner.username })).data).toBe("taken");
    expect((await stranger.db.rpc("claim_username", { p_username: "dashboard" })).data).toBe("reserved");
    expect((await stranger.db.rpc("claim_username", { p_username: "No Spaces" })).data).toBe("invalid");
  });
  it("go to exactly one of two people who ask at once", async () => {
    const wanted = `race-${randomUUID().slice(0, 8)}`;
    const results = await Promise.all([owner, stranger].map((u) => u.db.rpc("claim_username", { p_username: wanted })));
    expect(results.map((r) => r.data).sort()).toEqual(["ok", "taken"]);
    await owner.db.rpc("claim_username", { p_username: owner.username });
  });
  it("held by an unconfirmed sign-up are released after two days", async () => {
    const wanted = `squat-${randomUUID().slice(0, 8)}`;
    const { data } = await db.auth.admin.createUser({ email: `${wanted}@example.com`, password: randomUUID(), user_metadata: { username: wanted } });
    expect((await stranger.db.rpc("claim_username", { p_username: wanted })).data).toBe("taken");
    await db.auth.admin.deleteUser(data.user!.id);
    expect((await stranger.db.rpc("claim_username", { p_username: wanted })).data).toBe("ok");
  });
});

describe("saving from two tabs", () => {
  it("never overwrites silently", async () => {
    const user = await createUser("tabs");
    const save = (name: string) => user.db.rpc("save_profile_draft", {
      p_expected_revision: 1, p_display_name: name, p_bio: "", p_avatar_path: null as never, p_appearance: { look: "plain" }, p_widgets: [],
    });
    const results = await Promise.all([save("one"), save("two")]);
    expect(results.filter((r) => r.data === 2)).toHaveLength(1);
    expect(results.find((r) => r.error)?.error?.message).toBe("revision_conflict");
    await deleteUsers(user);
  });
});

describe("deleting an account", () => {
  it("removes everything that belonged to it", async () => {
    const user = await createUser("leaver");
    const { accountId } = await connectAccount(user);
    await publish(user);
    await deleteUsers(user);
    for (const table of ["profile_drafts", "published_profiles", "connected_accounts"] as const) {
      expect((await db.from(table).select("*").eq("profile_id", user.id)).data, table).toEqual([]);
    }
    expect((await db.from("instagram_credentials").select("*").eq("connected_account_id", accountId)).data).toEqual([]);
  });
});

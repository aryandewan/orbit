import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runSyncJob } from "@/features/integrations/instagram/sync";
import { orderEpisodes } from "@/features/journeys/ordering";
import { admin, connectAccount, createUser, deleteUsers, type TestUser } from "../support/db";
import { fakeMeta, post } from "../support/fake-meta";

const db = admin();
let user: TestUser, accountId: string, meta: ReturnType<typeof fakeMeta>, journeyId: string;

const sync = async (kind: "full" | "incremental" = "full") => {
  const { data } = await db.rpc("enqueue_sync_job", { p_account_id: accountId, p_kind: kind, p_trigger: "manual" });
  const result = await runSyncJob({ admin: db, graph: meta.graph }, data as string);
  expect(result?.status).toBe("succeeded");
};
const candidates = async () => (await user.db.from("journey_candidates").select("*, journey_candidate_media(*, media_items(caption))").eq("status", "open")).data!;
const episodes = async (status = "included") => {
  const { data } = await user.db.from("journey_media").select("*, media_items(id, caption, published_at, provider_media_id)").eq("journey_id", journeyId).eq("status", status);
  return orderEpisodes(data!.map((row) => ({ ...row, caption: row.media_items!.caption, sourceId: row.media_items!.provider_media_id, publishedAt: row.media_items!.published_at, number: row.episode_number })));
};
const captions = async (status?: string) => (await episodes(status)).map((e) => e.caption);

beforeAll(async () => {
  user = await createUser("journey");
  const account = await connectAccount(user);
  accountId = account.accountId;
  meta = fakeMeta(account.provider, [
    post(0, "Day 1 of Road to Radiant"), post(1, "Day 2 of Road to Radiant"), post(4, "Day 5 of Road to Radiant"), post(8, "Day 9 of Road to Radiant"),
    post(2, "my dog fell in the pool 😂"), post(3, "when the wifi drops mid clutch"), post(6, "setup tour #roadtoradiant"),
  ]);
  await sync();
});
afterAll(() => deleteUsers(user));

describe("from suggestion to journey", () => {
  it("suggests the series, sorted into sure and unsure", async () => {
    const [found, ...rest] = await candidates();
    expect(rest).toEqual([]);
    expect(found.title).toBe("Road to Radiant");
    const bucket = (name: string) => found.journey_candidate_media.filter((m) => m.bucket === name).map((m) => m.media_items!.caption);
    expect(bucket("strong")).toHaveLength(4);
    expect(bucket("unsure")).toEqual(["setup tour #roadtoradiant"]);
  });
  it("publishes nothing by itself", async () => {
    expect((await user.db.from("journeys").select("id")).data).toEqual([]);
  });
  it("becomes a private journey once confirmed, gaps kept", async () => {
    const [found] = await candidates();
    const strong = found.journey_candidate_media.filter((m) => m.bucket === "strong").map((m) => m.media_id);
    const { data, error } = await user.db.rpc("confirm_journey_candidate", {
      p_candidate_id: found.id, p_title: "Road to Radiant", p_visibility: "private", p_included: strong, p_excluded: [],
    }).single();
    expect(error).toBeNull();
    journeyId = data!.journey_id;
    expect(data!.journey_slug).toBe("road-to-radiant");
    expect((await episodes()).map((e) => e.number)).toEqual([1, 2, 5, 9]);
    expect(await captions("suggested")).toEqual(["setup tour #roadtoradiant"]);
    expect(await candidates()).toEqual([]);
  });
});

describe("after that", () => {
  it("adds a clear new episode by itself and leaves jokes out", async () => {
    meta.media.push(post(10, "Day 10 of Road to Radiant"), post(10.5, "me losing to a bot"));
    await sync("incremental");
    expect((await episodes()).map((e) => e.number)).toEqual([1, 2, 5, 9, 10]);
  });
  it("asks about a maybe", async () => {
    meta.media.push(post(11, "Day 11, so tired"));
    await sync("incremental");
    expect((await captions("suggested")).sort()).toEqual(["Day 11, so tired", "setup tour #roadtoradiant"]);
  });
  it("never re-adds a Reel the creator took out, however often it syncs", async () => {
    const target = (await episodes()).find((e) => e.number === 5)!;
    await user.db.rpc("decide_journey_media", { p_journey_id: journeyId, p_media_id: target.media_id, p_status: "rejected" });
    await sync("full");
    await sync("incremental");
    await sync("full");
    expect((await episodes()).map((e) => e.number)).toEqual([1, 2, 9, 10]);
  });
  it("remembers a yes and a no on the maybes", async () => {
    const waiting = await episodes("suggested");
    const yes = waiting.find((e) => e.caption!.startsWith("Day 11"))!, no = waiting.find((e) => e.caption!.startsWith("setup"))!;
    await user.db.rpc("decide_journey_media", { p_journey_id: journeyId, p_media_id: yes.media_id, p_status: "included" });
    await user.db.rpc("decide_journey_media", { p_journey_id: journeyId, p_media_id: no.media_id, p_status: "rejected" });
    await sync("full");
    expect(await captions("suggested")).toEqual([]);
    expect((await episodes()).map((e) => e.number)).toEqual([1, 2, 9, 10, 11]);
  });
  it("follows an edited caption but keeps a number the creator corrected", async () => {
    const [first, second] = await episodes();
    await user.db.rpc("correct_episode_number", { p_journey_id: journeyId, p_media_id: first.media_id, p_episode_number: 0 });
    meta.media.find((m) => m.id === first.sourceId)!.caption = "Day 7 of Road to Radiant";
    meta.media.find((m) => m.id === second.sourceId)!.caption = "Day 3 of Road to Radiant (I miscounted)";
    await sync("full");
    expect((await episodes()).map((e) => e.number)).toEqual([0, 3, 9, 10, 11]);
  });
  it("only suggests once adding by itself is off", async () => {
    await user.db.rpc("update_journey", { p_journey_id: journeyId, p_auto_add: false });
    meta.media.push(post(12, "Day 12 of Road to Radiant"));
    await sync("incremental");
    expect(await captions("suggested")).toEqual(["Day 12 of Road to Radiant"]);
    await user.db.rpc("update_journey", { p_journey_id: journeyId, p_auto_add: true });
  });
  it("refuses to put one Reel in two journeys", async () => {
    meta.media.push(...[1, 2, 3].map((n) => post(20 + n, `Week ${n} of Chud to Chad`)));
    await sync("incremental");
    const [found] = await candidates();
    const { data } = await user.db.rpc("confirm_journey_candidate", {
      p_candidate_id: found.id, p_title: "Chud to Chad", p_visibility: "private", p_included: found.journey_candidate_media.map((m) => m.media_id), p_excluded: [],
    }).single();
    const [taken] = await episodes();
    const { error } = await user.db.rpc("decide_journey_media", { p_journey_id: data!.journey_id, p_media_id: taken.media_id, p_status: "included" });
    expect(error?.message).toBe("in_another_journey");
    expect((await episodes()).some((e) => e.media_id === taken.media_id)).toBe(true);
  });
  it("keeps a shared address when the title changes, but not a private one", async () => {
    expect((await user.db.rpc("update_journey", { p_journey_id: journeyId, p_title: "The Climb" })).data).toBe("the-climb");
    await user.db.rpc("update_journey", { p_journey_id: journeyId, p_visibility: "public" });
    expect((await user.db.rpc("update_journey", { p_journey_id: journeyId, p_title: "Road to Radiant" })).data).toBe("the-climb");
  });
  it("drops a Reel that was deleted on Instagram", async () => {
    const [first] = await episodes();
    meta.media.splice(meta.media.findIndex((m) => m.id === first.sourceId), 1);
    await sync("full");
    const { data } = await db.from("media_items").select("import_status").eq("id", first.media_id).single();
    expect(data?.import_status).toBe("unavailable");
  });
});

describe("saying no", () => {
  it("means a dismissed series never comes back, even as it grows", async () => {
    meta.media.push(...[1, 2, 3].map((n) => post(30 + n, `Part ${n} of my couch restoration`)));
    await sync("incremental");
    const [found] = await candidates();
    expect(found.title).toBe("Couch Restoration");
    await user.db.rpc("set_candidate_dismissed", { p_candidate_id: found.id, p_dismissed: true });
    meta.media.push(post(35, "Part 4 of my couch restoration"));
    await sync("incremental");
    await sync("full");
    expect(await candidates()).toEqual([]);
  });
  it("can be undone", async () => {
    const { data } = await user.db.from("journey_candidates").select("id").eq("status", "dismissed").single();
    await user.db.rpc("set_candidate_dismissed", { p_candidate_id: data!.id, p_dismissed: false });
    expect(await candidates()).toHaveLength(1);
  });
  it("keeps a deleted journey from being suggested again", async () => {
    await user.db.rpc("delete_journey", { p_journey_id: journeyId });
    await sync("full");
    expect((await candidates()).map((c) => c.title)).toEqual(["Couch Restoration"]);
  });
});

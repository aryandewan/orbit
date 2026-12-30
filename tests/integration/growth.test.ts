import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { countableSource, loadOwnSource, rememberSource } from "@/features/growth/attribution";
import { admin, connectAccount, createUser, deleteUsers, publish, visitor, type TestUser } from "../support/db";

const db = admin();
let host: TestUser, other: TestUser;
let openJourney: string, linkJourney: string, closedJourney: string, foreignJourney: string;
const made: TestUser[] = [];
const newcomer = async (prefix = "new") => {
  const user = await createUser(prefix);
  made.push(user);
  return user;
};

const journeyOf = async (user: TestUser, accountId: string, slug: string, visibility: "public" | "link" | "private") => {
  const { data, error } = await db.from("journeys").insert({
    profile_id: user.id, connected_account_id: accountId, title: slug, slug, series_key: slug, visibility,
    signature: { version: 1, key: slug, words: [slug], label: "Day", total: null, tags: [] },
  }).select("id").single();
  if (error) throw error;
  return data.id;
};

beforeAll(async () => {
  [host, other] = await Promise.all([createUser("host"), createUser("other")]);
  const [mine, theirs] = await Promise.all([connectAccount(host), connectAccount(other)]);
  [openJourney, linkJourney, closedJourney, foreignJourney] = await Promise.all([
    journeyOf(host, mine.accountId, "open", "public"),
    journeyOf(host, mine.accountId, "linked", "link"),
    journeyOf(host, mine.accountId, "closed", "private"),
    journeyOf(other, theirs.accountId, "foreign", "public"),
  ]);
  await Promise.all([publish(host), publish(other)]);
});
afterAll(() => deleteUsers(host, other, ...made));

const key = () => randomBytes(32).toString("hex");
const none = null as unknown as string;

describe("the invitation", () => {
  const record = async (over: { page?: string; kind?: string; via?: string; journey?: string | null; key?: string } = {}) => {
    const { data, error } = await db.rpc("record_invite_event", {
      p_username: over.page ?? host.username, p_kind: over.kind ?? "invite_seen", p_via: over.via ?? "page",
      p_journey_id: (over.journey ?? null) as string, p_dedupe_key: over.key ?? key(),
    });
    return error ? error.code : data;
  };

  it("counts on a live page and on its open journeys", async () => {
    expect(await record()).toBe(true);
    expect(await record({ kind: "invite_tapped", via: "journey", journey: openJourney })).toBe(true);
    expect(await record({ via: "episode", journey: linkJourney })).toBe(true);
    const { data } = await db.from("invite_events").select("kind, via, journey_id, look").eq("profile_id", host.id).order("id");
    expect(data).toEqual([
      { kind: "invite_seen", via: "page", journey_id: null, look: "plain" },
      { kind: "invite_tapped", via: "journey", journey_id: openJourney, look: "plain" },
      { kind: "invite_seen", via: "episode", journey_id: linkJourney, look: "plain" },
    ]);
  });

  it("counts the same thing once, even twice at the same moment", async () => {
    const same = key();
    const answers = await Promise.all([record({ key: same }), record({ key: same }), record({ key: same })]);
    expect(answers.filter((answer) => answer === true)).toHaveLength(1);
  });

  it("doesn't count where it can't have been seen", async () => {
    expect(await record({ page: "nobody-has-this-name" })).toBe(false);
    expect(await record({ via: "journey", journey: closedJourney })).toBe(false);
    expect(await record({ via: "journey", journey: foreignJourney })).toBe(false);
    expect(await record({ via: "journey", journey: randomUUID() })).toBe(false);
    expect(await record({ via: "journey" })).toBe(false);
    expect(await record({ via: "page", journey: openJourney })).toBe(false);
    expect(await record({ kind: "profile_view" })).toBe("23514");
  });

  it("stays out of the creator's own numbers", async () => {
    const events = await db.from("analytics_events").select("id").eq("profile_id", host.id);
    expect(events.data).toEqual([]);
  });
});

describe("where a new creator came from", () => {
  const row = async (user: TestUser) =>
    (await db.from("acquisitions").select("referrer_id, journey_id, via, look").eq("profile_id", user.id).maybeSingle()).data;

  it("is kept with the page, the journey and the place", async () => {
    const [a, b, c] = await Promise.all([newcomer(), newcomer(), newcomer()]);
    await rememberSource(a.id, { from: host.username, via: "page" });
    await rememberSource(b.id, { from: host.username, via: "journey", journey: "open" });
    await rememberSource(c.id, { from: host.username, via: "episode", journey: "linked" });
    expect(await row(a)).toEqual({ referrer_id: host.id, journey_id: null, via: "page", look: "plain" });
    expect(await row(b)).toEqual({ referrer_id: host.id, journey_id: openJourney, via: "journey", look: "plain" });
    expect(await row(c)).toEqual({ referrer_id: host.id, journey_id: linkJourney, via: "episode", look: "plain" });
  });

  it("never names a journey that is private or someone else's", async () => {
    const [a, b] = await Promise.all([newcomer(), newcomer()]);
    await rememberSource(a.id, { from: host.username, via: "journey", journey: "closed" });
    await rememberSource(b.id, { from: host.username, via: "journey", journey: "foreign" });
    expect(await row(a)).toMatchObject({ referrer_id: host.id, journey_id: null });
    expect(await row(b)).toMatchObject({ referrer_id: host.id, journey_id: null });
  });

  it("is written once: the first one stays", async () => {
    const user = await newcomer();
    await Promise.all([1, 2, 3].map(() => rememberSource(user.id, { from: host.username, via: "page" })));
    await rememberSource(user.id, { from: other.username, via: "page" });
    expect(await row(user)).toMatchObject({ referrer_id: host.id });
    const { count } = await db.from("acquisitions").select("*", { count: "exact", head: true }).eq("profile_id", user.id);
    expect(count).toBe(1);
  });

  it("doesn't count people who invite themselves", async () => {
    await rememberSource(host.id, { from: host.username, via: "page" });
    expect(await row(host)).toBeNull();

    const name = `self-${randomBytes(4).toString("hex")}`;
    const account = async (email: string, username: string) => {
      const { data, error } = await db.auth.admin.createUser({ email, password: randomUUID(), email_confirm: true, user_metadata: { username } });
      if (error) throw error;
      return data.user.id;
    };
    const first = await account(`${name}@gmail.com`, name);
    const again = await account(`${name.replace("-", "-.")}+two@googlemail.com`, `${name}-b`);
    try {
      const live = await db.from("published_profiles").insert({ profile_id: first, draft_revision: 1, document: { version: 1, appearance: { look: "plain" } } });
      expect(live.error).toBeNull();
      const invited = async (id: string) =>
        (await db.rpc("record_acquisition", { p_profile_id: id, p_from: name, p_via: "page", p_journey: none })).data;
      expect(await invited(again)).toBe(false);
      expect(await invited((await newcomer()).id)).toBe(true);
    } finally {
      await Promise.all([first, again].map((id) => db.auth.admin.deleteUser(id)));
    }
  });

  it("doesn't count accounts that were already there", async () => {
    const [old, done] = await Promise.all([newcomer(), newcomer()]);
    await db.from("profiles").update({ created_at: new Date(Date.now() - 11 * 60_000).toISOString() }).eq("id", old.id);
    await db.from("profiles").update({ onboarding_completed_at: new Date().toISOString() }).eq("id", done.id);
    await rememberSource(old.id, { from: host.username, via: "page" });
    await rememberSource(done.id, { from: host.username, via: "page" });
    expect(await row(old)).toBeNull();
    expect(await row(done)).toBeNull();
  });

  it("ignores pages that don't exist or were taken down, and never throws", async () => {
    const [user, down] = await Promise.all([newcomer(), newcomer("down")]);
    await publish(down);
    await down.db.rpc("set_profile_live", { p_live: false });
    await rememberSource(user.id, { from: "nobody-has-this-name", via: "page" });
    await rememberSource(user.id, { from: down.username, via: "page" });
    await rememberSource("not-an-id", { from: host.username, via: "page" });
    await rememberSource(user.id, null);
    expect(await row(user)).toBeNull();
  });

  it("outlives the page that brought them, and goes with the new creator", async () => {
    const [gone, user] = await Promise.all([newcomer("gone"), newcomer()]);
    await publish(gone);
    await rememberSource(user.id, { from: gone.username, via: "page" });
    await deleteUsers(gone);
    expect(await row(user)).toMatchObject({ referrer_id: null, via: "page" });
    await deleteUsers(user);
    expect(await row(user)).toBeNull();
  });

  it("doesn't get in the way when both delete their accounts at once", async () => {
    const pairs = await Promise.all(Array.from({ length: 6 }, async () => {
      const [creator, brought] = await Promise.all([createUser("pair"), createUser("pair")]);
      await journeyOf(creator, (await connectAccount(creator)).accountId, "open", "public");
      await publish(creator);
      await rememberSource(brought.id, { from: creator.username, via: "journey", journey: "open" });
      expect(await row(brought)).toMatchObject({ referrer_id: creator.id, via: "journey" });
      return [creator, brought];
    }));
    const answers = await Promise.all(pairs.flat().map((user) => db.auth.admin.deleteUser(user.id)));
    expect(answers.map(({ error }) => error)).toEqual(Array(12).fill(null));
  });

  it("changes nothing about what either of them can do", async () => {
    const user = await newcomer();
    await rememberSource(user.id, { from: host.username, via: "journey", journey: "open" });
    expect((await user.db.from("journeys").select("id").eq("profile_id", host.id)).data).toEqual([]);
    expect((await user.db.rpc("update_journey", { p_journey_id: openJourney, p_visibility: "private" })).error?.message).toBe("not_found");
    expect((await host.db.from("profiles").select("id").eq("id", user.id)).data).toEqual([]);
    for (const table of ["acquisitions", "invite_events"] as const) {
      expect((await host.db.from(table).select("*")).error?.code, table).toBe("42501");
    }
  });

  it("is told only to the person it's about", async () => {
    const user = await newcomer();
    await rememberSource(user.id, { from: host.username, via: "journey", journey: "open" });
    expect(await loadOwnSource(user.db)).toEqual({ via: "journey", page: host.username, at: expect.any(String) });
    expect(await loadOwnSource(host.db)).toBeNull();
    expect((await visitor().rpc("my_source")).error?.code).toBe("42501");
  });
});

describe("the report", () => {
  it("adds up from being seen to going live", async () => {
    const guide = await newcomer("guide");
    const { accountId } = await connectAccount(guide);
    const journey = await journeyOf(guide, accountId, "mornings", "public");
    await publish(guide);
    const event = (kind: string, via = "page", journeyId = none) =>
      db.rpc("record_invite_event", { p_username: guide.username, p_kind: kind, p_via: via, p_journey_id: journeyId, p_dedupe_key: key() });
    await Promise.all([
      ...Array.from({ length: 8 }, () => event("invite_seen")),
      ...Array.from({ length: 2 }, () => event("invite_seen", "journey", journey)),
      event("invite_tapped"), event("invite_tapped"), event("invite_tapped"),
      event("invite_tapped", "journey", journey),
    ]);

    // Three arrive. One stops at the email, one stops after it, one goes all the way.
    const [, stopped, finished] = await Promise.all([newcomer(), newcomer(), newcomer()]).then(async ([a, b, c]) => {
      const waiting = await db.auth.admin.createUser({ email: `${a.username}-w@example.com`, password: randomUUID(), user_metadata: { username: `${a.username}-w` } });
      made.push({ ...a, id: waiting.data.user!.id });
      await rememberSource(waiting.data.user!.id, { from: guide.username, via: "page" });
      return [a, b, c];
    });
    await rememberSource(stopped.id, { from: guide.username, via: "page" });
    await rememberSource(finished.id, { from: guide.username, via: "journey", journey: "mornings" });
    await connectAccount(finished);
    await publish(finished);
    await db.from("profiles").update({ onboarding_completed_at: new Date().toISOString() }).eq("id", finished.id);

    const today = new Date().toISOString().slice(0, 10);
    const report = async (by: string) => {
      const { data, error } = await db.rpc("growth_report", { p_from: today, p_to: today, p_by: by });
      if (error) throw error;
      return data;
    };
    expect((await report("page")).find((line) => line.name === guide.username)).toEqual({
      name: guide.username, seen: 10, tapped: 4, signed_up: 3, registered: 2, set_up: 1, connected: 1, went_live: 1,
      tapped_pct: 40, registered_pct: 50, set_up_pct: 50,
    });
    expect((await report("journey")).find((line) => line.name === `${guide.username}/journey/mornings`)).toMatchObject({
      seen: 2, tapped: 1, signed_up: 1, registered: 1, set_up: 1, tapped_pct: 50, registered_pct: 100, set_up_pct: 100,
    });
    const [total] = await report("total");
    const sum = (lines: { registered: number }[]) => lines.reduce((all, line) => all + line.registered, 0);
    for (const by of ["day", "via", "look", "page"]) expect(sum(await report(by)), by).toBe(total.registered);
    expect((await report("day")).map((line) => line.name)).toEqual([today]);
    expect(JSON.stringify(await report("page"))).not.toMatch(/@|example\.com/);
  });

  it("is only for whoever runs Orbit", async () => {
    const range = { p_from: "2026-01-01", p_to: "2026-12-31" };
    for (const client of [visitor(), host.db]) expect((await client.rpc("growth_report", range)).error?.code).toBe("42501");
    expect((await db.rpc("growth_report", { ...range, p_by: "email" })).error?.message).toBe("invalid_group");
    expect((await db.rpc("growth_report", { p_from: "2020-01-01", p_to: "2020-01-31" })).data).toEqual([]);
  });

  it("forgets seen and tapped after 400 days", async () => {
    const old = key(), recent = key();
    const line = { profile_id: host.id, kind: "invite_seen", via: "page" };
    const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
    await db.from("invite_events").insert([
      { ...line, dedupe_key: old, occurred_at: ago(401) },
      { ...line, dedupe_key: recent, occurred_at: ago(399) },
    ]);
    await db.rpc("run_maintenance");
    expect((await db.from("invite_events").select("dedupe_key").in("dedupe_key", [old, recent])).data).toEqual([{ dedupe_key: recent }]);
  });
});

it("a source that can't be read is no source", async () => {
  // Anything odd is turned away before the session is even looked at.
  for (const value of [undefined, "x", { from: "a b", via: "page" }]) expect(await countableSource(value)).toBeNull();
});

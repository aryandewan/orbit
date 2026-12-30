import { afterEach, describe, expect, it, vi } from "vitest";
import { eventSchema } from "@/features/analytics/events";
import { dedupeKey, recordEvent } from "@/features/analytics/record";
import { withSource } from "@/features/growth/link";
import { readSource } from "@/features/growth/source";
import { footFor, inviteFor, journeysFor, VISITOR, type Viewer } from "@/features/growth/viewer";
import { journeyUnit, upcomingName } from "@/features/journeys/episode-title";
import { toEpisodes } from "@/features/journeys/showcase";
import { hideInsideApps, isInsideApp } from "@/lib/in-app-browser";

process.env.INTEGRATION_ENCRYPTION_KEY ??= Buffer.alloc(32, 7).toString("base64");
afterEach(() => vi.unstubAllEnvs());

const half: Viewer = { state: "half", username: "thandi" };
const noig: Viewer = { state: "noig", username: "thandi", live: true };
const page: Viewer = { state: "page", username: "thandi", live: true };
const source = { from: "kavya", via: "journey", journey: "sixty-mornings" } as const;

describe("where someone came from", () => {
  it("survives the trip through an address", () => {
    const address = withSource("/signup", source);
    expect(address).toBe("/signup?from=kavya&via=journey&journey=sixty-mornings");
    expect(readSource(new URL(address, "https://orbit.test").searchParams)).toEqual(source);
    expect(withSource("/signup?u=rui", { from: "kavya", via: "page" })).toBe("/signup?u=rui&from=kavya&via=page");
    expect(withSource("/signup", null)).toBe("/signup");
  });

  it("is nothing at all when the address was changed into something odd", () => {
    const odd = [
      undefined, null, "", "kavya", 7, [], {},
      { from: "kavya" },
      { via: "page" },
      { from: "kavya", via: "discount" },
      { from: "../admin", via: "page" },
      { from: "Kavya Menon", via: "page" },
      { from: "a".repeat(400), via: "page" },
      { from: ["kavya", "rui"], via: "page" },
      { from: "kavya' or 1=1 --", via: "page" },
      { from: "kavya", via: "journey", journey: "../../x" },
      { from: "kavya", via: "journey", journey: "x".repeat(81) },
    ];
    for (const value of odd) expect(readSource(value), JSON.stringify(value)).toBeNull();
  });

  it("keeps nothing but the three names", () => {
    const params = new URLSearchParams("from=kavya&via=page&u=thandi&email=a@example.com&next=/dashboard");
    expect(readSource(params)).toEqual({ from: "kavya", via: "page" });
  });
});

describe("the words for who's looking", () => {
  it("invite a visitor, and say which page they were on", () => {
    expect(footFor(VISITOR, "kavya")).toMatchObject({ action: "Create your own page", href: "/signup?from=kavya&via=page", invites: true });
    expect(inviteFor(VISITOR, source)).toMatchObject({ action: "Start your own journey", href: withSource("/signup", source), invites: true });
    expect(journeysFor(VISITOR, "kavya", "j1")).toBeNull();
  });

  it("send everyone with an account to their own things, and never count them", () => {
    const feet = [half, noig, page, { ...page, live: false }, { ...page, username: "kavya" }].map((viewer) => footFor(viewer, "kavya"));
    expect(feet.map((foot) => foot.href)).toEqual(["/onboarding", "/thandi", "/thandi", "/dashboard/editor", "/dashboard/editor"]);
    expect(feet.every((foot) => !foot.invites)).toBe(true);
    expect(inviteFor(half, source)).toMatchObject({ href: "/onboarding", invites: false });
    expect(inviteFor(noig, source)).toMatchObject({ href: "/onboarding/instagram", invites: false });
  });

  it("leave out the invitation for creators who have all of it", () => {
    expect(inviteFor(page, source)).toBeNull();
    expect(inviteFor({ ...noig, username: "kavya" }, source)).toBeNull();
    expect(journeysFor(page, "kavya", "j1")).toEqual({ label: "Your journeys", href: "/dashboard/journeys" });
    expect(journeysFor({ ...page, username: "kavya" }, "kavya", "j1")).toEqual({ label: "Edit this journey", href: "/dashboard/journeys/j1" });
  });

  it("work before an address is claimed, and with a long site address", () => {
    expect(footFor({ state: "half", username: null }, "kavya").line).toBe("Your page is started.");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://orbit.page");
    expect(footFor(half, "kavya").address).toBe("orbit.page/thandi");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://a-rather-long-address.example.com");
    expect(footFor(half, "kavya").address).toBe("thandi");
  });
});

describe("browsers inside other apps", () => {
  const phone = "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
  const android = "Mozilla/5.0 (Linux; Android 16; Pixel 10";
  it("are told apart from real ones", () => {
    for (const agent of [
      `${phone} Mobile/23A341 Instagram 385.0.0.33.70 (iPhone17,2; iOS 19_0; en_GB)`,
      `${phone} Mobile/23A341 [FBAN/FBIOS;FBAV/530.0.0.38.93]`,
      `${android}; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36`,
    ]) expect(isInsideApp(agent), agent).toBe(true);
    for (const agent of [
      `${phone} Version/19.0 Mobile/15E148 Safari/604.1`,
      `${phone} CriOS/143.0.0.0 Mobile/15E148 Safari/604.1`,
      `${android}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36`,
    ]) expect(isInsideApp(agent), agent).toBe(false);
  });

  it("get the same answer from the script that runs before React", () => {
    const run = (userAgent: string) => {
      const box = { hidden: false };
      new Function("navigator", "document", hideInsideApps("_r_1_"))({ userAgent }, { getElementById: (id: string) => (id === "_r_1_" ? box : null) });
      return box.hidden;
    };
    expect(run(`${phone} Mobile/23A341 [FBAN/FBIOS;FBAV/530.0.0.38.93]`)).toBe(true);
    expect(run(`${phone} Version/19.0 Mobile/15E148 Safari/604.1`)).toBe(false);
  });
});

describe("what comes after the last episode", () => {
  const episodes = (label: string | null, captions: string[]) =>
    toEpisodes(
      captions.map((caption, i) => ({
        id: `m${i}`, sourceId: `${i}`, label, number: label ? i + 1 : null, caption,
        permalink: "https://www.instagram.com/reel/x/", coverUrl: null, publishedAt: new Date(Date.UTC(2026, 0, i + 1)).toISOString(),
      })),
    );

  it("counts in the journey's own word", () => {
    const weeks = episodes("Week", ["Week 1 of pottery", "Week 2 of pottery"]);
    expect(journeyUnit(weeks)).toBe("week");
    expect(upcomingName(weeks)).toBe("Week 3");
  });

  it("makes nothing up when a journey doesn't count", () => {
    const loose = episodes(null, ["Studio, morning", "Studio, evening"]);
    expect(journeyUnit(loose)).toBe("episode");
    expect(upcomingName(loose)).toBeNull();
    expect(upcomingName([])).toBeNull();
  });

  it("promises no next one after the last of a set number", () => {
    expect(upcomingName(episodes("Day", ["Day 1 of 3", "Day 2 of 3"]))).toBe("Day 3");
    expect(upcomingName(episodes("Day", ["Day 1 of 3", "Day 2 of 3", "Day 3 of 3"]))).toBeNull();
  });
});

describe("counting the invitation", () => {
  const headers = new Headers({ "x-forwarded-for": "203.0.113.7", "x-real-ip": "203.0.113.7", "user-agent": "Mozilla/5.0" });
  const event = eventSchema.parse({ u: "kavya", kind: "invite_seen", v: "journey", j: "7b0a0c52-6b7e-4b8e-9a39-0f3f4d7f0a11" });
  const now = Date.UTC(2026, 11, 31, 12);
  const database = (answer: object) => {
    const rpc = vi.fn(async () => answer);
    return { rpc, admin: { rpc } as unknown as Parameters<typeof recordEvent>[0] };
  };

  it("keeps the three places apart", () => {
    expect(eventSchema.safeParse({ u: "kavya", kind: "invite_seen", v: "popup" }).success).toBe(false);
    expect(dedupeKey(event, headers, now)).not.toBe(dedupeKey({ ...event, v: "episode" }, headers, now));
  });

  it("goes to its own table, without anything about the visitor", async () => {
    const { rpc, admin } = database({ data: true, error: null });
    expect(await recordEvent(admin, event, { headers, viewer: null, now })).toBe(true);
    expect(rpc).toHaveBeenCalledExactlyOnceWith("record_invite_event", {
      p_username: "kavya", p_kind: "invite_seen", p_via: "journey", p_journey_id: event.j, p_dedupe_key: expect.stringMatching(/^[0-9a-f]{64}$/),
    });
    expect(JSON.stringify(rpc.mock.calls)).not.toMatch(/203\.0\.113|Mozilla/);
  });

  it("skips people who are signed in, and events that don't say where", async () => {
    const { rpc, admin } = database({ data: true, error: null });
    expect(await recordEvent(admin, event, { headers, viewer: "someone", now })).toBe(false);
    expect(await recordEvent(admin, { ...event, v: undefined }, { headers, viewer: null, now })).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("gives up quietly when the database can't be reached", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { admin } = database({ data: null, error: { code: "57P01" } });
    expect(await recordEvent(admin, event, { headers, viewer: null, now })).toBe(false);
    vi.restoreAllMocks();
  });
});

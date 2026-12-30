import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bars, niceTop, rangeOf } from "@/features/analytics/chart";
import { eventSchema } from "@/features/analytics/events";
import { nameSources } from "@/features/analytics/labels";
import { dedupeKey, looksAutomated, referrerHost } from "@/features/analytics/record";
import { cleanUsername, usernameSchema } from "@/features/auth/schemas";
import { reportedPath, reportSchema } from "@/features/reports/schema";

process.env.INTEGRATION_ENCRYPTION_KEY ??= Buffer.alloc(32, 7).toString("base64");

describe("usernames", () => {
  it("every address Orbit uses itself is reserved", () => {
    const sql = readFileSync("supabase/migrations/20261230100000_identity.sql", "utf8");
    const reserved = new Set([...sql.matchAll(/\('([a-z0-9-]+)'\)/g)].map((match) => match[1]));
    const routes = readdirSync("app", { withFileTypes: true }).flatMap((entry) =>
      entry.name.startsWith("(")
        ? readdirSync(`app/${entry.name}`)
        : entry.isDirectory() || /^(icon|apple-icon|opengraph-image|robots|sitemap)\./.test(entry.name)
          ? [entry.name.replace(/\..*$/, "")]
          : [],
    );
    const folders = readdirSync("public", { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
    const names = [...routes, ...folders].filter((name) => !name.startsWith("[") && usernameSchema.safeParse(name).success);
    expect(names).toContain("dashboard");
    expect(names.filter((name) => !reserved.has(name))).toEqual([]);
  });

  it("are tidied while typing and checked when sent", () => {
    expect(cleanUsername("Kavya Menon!")).toBe(cleanUsername("kavya menon"));
    for (const bad of ["ab", "-kavya", "kavya-", "Kavya", "a".repeat(25), "ka.vya", "ka/vya"]) {
      expect(usernameSchema.safeParse(bad).success, bad).toBe(false);
    }
    expect(usernameSchema.safeParse("kavya-2").success).toBe(true);
  });
});

describe("visits", () => {
  const headers = (ip: string, agent = "Mozilla/5.0") => new Headers({ "x-forwarded-for": ip, "x-real-ip": ip, "user-agent": agent });
  const view = { u: "kavya", kind: "profile_view" } as const;
  const noon = Date.UTC(2026, 11, 30, 12);

  it("count someone once in half an hour, without keeping who they are", () => {
    const key = dedupeKey(view, headers("203.0.113.7"), noon);
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(dedupeKey(view, headers("203.0.113.7"), noon + 60_000)).toBe(key);
    expect(dedupeKey(view, headers("203.0.113.7"), noon + 31 * 60_000)).not.toBe(key);
    expect(dedupeKey(view, headers("203.0.113.7", "Another browser"), noon)).not.toBe(key);
    expect(dedupeKey({ ...view, u: "rui" }, headers("203.0.113.7"), noon)).not.toBe(key);
  });

  it("leave out robots", () => {
    expect(looksAutomated("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(looksAutomated("facebookexternalhit/1.1")).toBe(true);
    expect(looksAutomated(null)).toBe(true);
    expect(looksAutomated("Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 Instagram 350.0")).toBe(false);
  });

  it("keep only the host people came from", () => {
    expect(referrerHost("https://l.instagram.com/?u=secret")).toBe("instagram.com");
    expect(referrerHost("http://localhost:3000/kavya")).toBeNull();
    expect(referrerHost("android-app://com.example")).toBeNull();
    expect(referrerHost("nonsense")).toBeNull();
  });

  it("accept only the events Orbit sends", () => {
    expect(eventSchema.safeParse(view).success).toBe(true);
    expect(eventSchema.safeParse({ ...view, kind: "follow" }).success).toBe(false);
    expect(eventSchema.safeParse({ ...view, w: "1 or 1=1" }).success).toBe(false);
  });

  it("put sources in words", () => {
    expect(
      nameSources([
        { host: "instagram.com", views: 3 },
        { host: null, views: 9 },
        { host: "google.co.in", views: 1 },
        { host: "bing.com", views: 1 },
        { host: "notinstagram.com", views: 1 },
      ]),
    ).toEqual([
      { label: "Typed, saved or an app", views: 9 },
      { label: "Instagram", views: 3 },
      { label: "Search", views: 2 },
      { label: "notinstagram.com", views: 1 },
    ]);
  });
});

describe("the chart", () => {
  const days = (count: number) =>
    Array.from({ length: count }, (_, index) => ({ day: new Date(Date.UTC(2026, 0, 1 + index)).toISOString().slice(0, 10), value: 1 }));

  it("has a round top with a whole middle", () => {
    for (const most of [0, 1, 3, 7, 11, 49, 101, 999, 4321]) {
      expect(niceTop(most)).toBeGreaterThanOrEqual(most);
      expect(Number.isInteger(niceTop(most) / 2)).toBe(true);
    }
  });
  it("switches from days to weeks without losing a visit", () => {
    expect(bars(days(90))).toHaveLength(90);
    const year = bars(days(365));
    expect(year).toHaveLength(53);
    expect(year.reduce((sum, bar) => sum + bar.value, 0)).toBe(365);
    expect(year.at(-1)?.to).toBe("2026-12-31");
  });
  it("falls back to a month for anything odd in the address", () => {
    expect(rangeOf("90").days).toBe(90);
    expect(rangeOf("99999").days).toBe(30);
    expect(rangeOf(["7", "30"]).days).toBe(30);
  });
});

describe("reports", () => {
  it.each([
    ["/kavya", "/kavya"],
    ["orbit.me/Kavya", "/kavya"],
    ["https://orbit.me/kavya/journey/sixty-mornings?e=1", "/kavya/journey/sixty-mornings"],
  ])("understand %s", (typed, path) => expect(reportedPath(typed)?.path).toBe(path));
  it.each(["", "/", "/kavya/settings", "/a/b/c", "javascript:alert(1)"])("refuse %j", (typed) => expect(reportedPath(typed)).toBeNull());
  it("need a reason, not an email", () => {
    const report = { page: "/kavya", reason: "scam", details: "", email: "", website: "" };
    expect(reportSchema.safeParse(report).success).toBe(true);
    expect(reportSchema.safeParse({ ...report, reason: "" }).success).toBe(false);
    expect(reportSchema.safeParse({ ...report, email: "nope" }).success).toBe(false);
  });
});

import { createHmac, randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { classifyGraphError } from "@/features/integrations/instagram/errors";
import { createGraphClient } from "@/features/integrations/instagram/graph";
import { checkState, issueState } from "@/features/integrations/instagram/oauth-state";
import { readSignedRequest } from "@/features/integrations/instagram/signed-request";
import { readUsage } from "@/features/integrations/instagram/usage";
import { decryptSecret, encryptSecret, safeEqual } from "@/lib/security/crypto";
import { safeNextPath } from "@/lib/security/redirects";
import { isInstagramCover, isInstagramPermalink, normalizeHttpUrl } from "@/lib/security/urls";
import { graphConfig } from "../support/fake-meta";

const key = randomBytes(32).toString("base64");

describe("stored tokens", () => {
  it("come back out only with the right key, account and contents", () => {
    const sealed = encryptSecret("secret", "account-a", key);
    expect(sealed).not.toContain("secret");
    expect(encryptSecret("secret", "account-a", key)).not.toBe(sealed);
    expect(decryptSecret(sealed, "account-a", key)).toBe("secret");
    expect(() => decryptSecret(sealed, "account-b", key)).toThrow();
    expect(() => decryptSecret(sealed, "account-a", randomBytes(32).toString("base64"))).toThrow();
    const parts = sealed.split(".");
    parts[3] = Buffer.from("tamper").toString("base64url");
    expect(() => decryptSecret(parts.join("."), "account-a", key)).toThrow();
  });
  it("compares secrets of any length", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});

describe("OAuth state", () => {
  const user = "11111111-1111-4111-8111-111111111111";
  const other = "22222222-2222-4222-8222-222222222222";
  const { state, cookie } = issueState(user, "settings", key, 1000);
  const check = (input: object, now = 2000) => checkState({ cookie, state, userId: user, ...input }, key, now);

  it("accepts the same browser and person", () => expect(check({})).toEqual({ ok: true, returnTo: "settings" }));
  it.each([
    ["a wrong state", { state: "x".repeat(43) }],
    ["no state", { state: null }],
    ["no cookie", { cookie: undefined }],
    ["a forged cookie", { cookie: "v1.a.b.c" }],
    ["another person", { userId: other }],
  ])("refuses %s", (_name, input) => expect(check(input)).toEqual({ ok: false }));
  it("refuses a late answer", () => expect(check({}, 1000 + 601_000)).toEqual({ ok: false }));
  it("is different every time", () => expect(issueState(user, "settings", key).state).not.toBe(state));
});

describe("login address", () => {
  it("follows Unified Login: a configuration, no scope, no secret", () => {
    const url = new URL(createGraphClient(graphConfig).loginUrl("the-state"));
    expect(url.origin + url.pathname).toBe("https://www.facebook.com/dialog/oauth");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: "1000", config_id: "2000", redirect_uri: graphConfig.redirectUri, response_type: "code", prompt: "login", state: "the-state",
    });
    expect(url.href).not.toContain(graphConfig.appSecret);
  });
});

describe("Meta's signed requests", () => {
  const sign = (payload: object, secret = "app-secret") => {
    const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
    return `${createHmac("sha256", secret).update(body).digest("base64url")}.${body}`;
  };
  const good = { algorithm: "HMAC-SHA256", issued_at: 1, user_id: "218471" };
  it("accepts a real one", () => expect(readSignedRequest(sign(good), "app-secret")).toEqual({ userId: "218471" }));
  it.each([
    ["the wrong secret", sign(good, "other")],
    ["another algorithm", sign({ ...good, algorithm: "none" })],
    ["no user", sign({ algorithm: "HMAC-SHA256" })],
    ["a changed payload", `${sign(good).split(".")[0]}.${Buffer.from('{"user_id":"1"}').toString("base64url")}`],
    ["nonsense", "nope"],
    ["nothing", undefined],
  ])("refuses %s", (_name, value) => expect(readSignedRequest(value, "app-secret")).toBeNull());
});

describe("Meta's errors", () => {
  const kind = (code: number, status = 400) => classifyGraphError(status, { error: { code } }, null).kind;
  it("sorts them by what to do next", () => {
    expect([4, 17, 32, 613, 80002].map((c) => kind(c))).toEqual(Array(5).fill("rate_limited"));
    expect([190, 102].map((c) => kind(c))).toEqual(["auth", "auth"]);
    expect([10, 200, 299, 3].map((c) => kind(c))).toEqual(Array(4).fill("permission"));
    expect([1, 2].map((c) => kind(c))).toEqual(["transient", "transient"]);
    expect(classifyGraphError(503, null, null).kind).toBe("transient");
    expect(classifyGraphError(400, "<html>", null).kind).toBe("unexpected");
  });
  it("never repeats Meta's message, which can quote the request", () => {
    const error = classifyGraphError(400, { error: { code: 190, message: "token EAAB123 is bad" } }, null);
    expect(JSON.stringify(error) + error.message).not.toContain("EAAB");
  });
  it("reads both usage headers and survives broken ones", () => {
    const usage = readUsage(new Headers({
      "x-app-usage": '{"call_count":28,"total_time":25,"total_cputime":25}',
      "x-business-use-case-usage": '{"1":[{"type":"instagram","call_count":91,"total_cputime":2,"total_time":3,"estimated_time_to_regain_access":5}]}',
    }));
    expect(usage).toEqual({ percent: 91, retryAfterSeconds: 300 });
    expect(readUsage(new Headers({ "x-app-usage": "{" }))).toEqual({ percent: 0, retryAfterSeconds: null });
  });
});

describe("where people are sent after signing in", () => {
  it("allows pages inside the app", () => {
    expect(safeNextPath("/dashboard/journeys?x=1")).toBe("/dashboard/journeys?x=1");
    expect(safeNextPath("/onboarding")).toBe("/onboarding");
  });
  it.each([
    "https://evil.example", "//evil.example", "/\\evil.example", "/dashboard/../../evil", "/dashboardx", "/\t/evil.example",
    "javascript:alert(1)", "", null, ["/dashboard"], "/auth/callback",
  ])("refuses %j", (value) => expect(safeNextPath(value)).toBe("/dashboard"));
});

describe("links on pages", () => {
  it.each([
    ["example.com", "https://example.com/"],
    [" https://example.com/a?b=c ", "https://example.com/a?b=c"],
    ["http://example.com", "http://example.com/"],
  ])("accepts %s", (input, output) => expect(normalizeHttpUrl(input)).toBe(output));
  it.each([
    "javascript:alert(1)", "JaVaScRiPt:alert(1)", "data:text/html,x", "vbscript:x", "file:///etc/passwd", "java\nscript:alert(1)",
    "https://user:pass@example.com", "localhost", "https://localhost", "mailto:a@b.co", "", "not a url",
  ])("refuses %s", (input) => expect(normalizeHttpUrl(input)).toBeNull());
  it("trusts only Instagram's own hosts for imported links and covers", () => {
    expect(isInstagramPermalink("https://www.instagram.com/reel/abc/")).toBe(true);
    expect(isInstagramPermalink("https://instagram.com.evil.example/reel/abc/")).toBe(false);
    expect(isInstagramPermalink("http://www.instagram.com/reel/abc/")).toBe(false);
    expect(isInstagramCover("https://scontent-lhr8-1.cdninstagram.com/v/x.jpg")).toBe(true);
    expect(isInstagramCover("https://evilcdninstagram.com/x.jpg")).toBe(false);
  });
});

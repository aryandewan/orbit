/**
 * A stand-in for Meta, for local development and end-to-end tests.
 * Run it with `npm run fake-meta` and set META_FAKE_ORIGIN in .env.local.
 * Every caption is invented. It keeps no data and checks what Orbit sends.
 */
import { createServer, type ServerResponse } from "node:http";

type Media = Record<string, string | undefined>;
type Scenario = {
  accounts: { id: string; username: string }[];
  media: Media[];
  /** "none" | "revoked" | "limited" | "down" | "permission" */
  failure: string;
};

const port = Number(process.env.FAKE_META_PORT ?? 4010);
const DAY = 86_400_000;

function reel(id: string, daysAgo: number, caption: string | undefined, extra: Media = {}): Media {
  return {
    id,
    caption,
    media_type: "VIDEO",
    media_product_type: "REELS",
    thumbnail_url: `https://scontent.cdninstagram.com/v/${id}.jpg`,
    permalink: `https://www.instagram.com/reel/${id}/`,
    timestamp: new Date(Date.now() - daysAgo * DAY).toISOString().replace(/\.\d+Z$/, "+0000"),
    ...extra,
  };
}

/** One creator with a numbered series, a series without numbers, and jokes. */
export function sampleMedia(prefix: string): Media[] {
  const topics = ["we start in Bronze", "lost every game", "new crosshair", "aim training only", "silver at last", "one tilt break", "smokes", "duo with my brother"];
  const days = [1, 2, 3, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15, 16, 18, 19];
  const jokes = ["when your duo says trust me 💀 #valorant", "my mom calling me for dinner mid clutch", "he said ONE more game", undefined, "the enemy team has a family you know", "me at 3am", "buying a skin instead of groceries", "this lobby was cursed", "sound on for the end", "she typed ez and I left"];
  const weekly = ["first gym day", "learning to squat", "meal prep, badly", "one month in"];
  return [
    ...days.map((day, i) => reel(`${prefix}1${String(day).padStart(3, "0")}`, 60 - day * 2, `Day ${day} of Road to Radiant, ${topics[i % topics.length]} #valorant #roadtoradiant`)),
    ...weekly.map((topic, i) => reel(`${prefix}2${String(i).padStart(3, "0")}`, 58 - i * 7.3, `Chud to Chad: ${topic}`)),
    ...jokes.map((caption, i) => reel(`${prefix}3${String(i).padStart(3, "0")}`, 55.5 - i * 4.7, caption)),
    reel(`${prefix}4001`, 30.2, "my full setup tour #roadtoradiant"),
    reel(`${prefix}4002`, 20.6, "Day 20 pain"),
    reel(`${prefix}5001`, 12, "a photo dump", { media_type: "CAROUSEL_ALBUM", media_product_type: "FEED" }),
    reel(`${prefix}5002`, 10, "a feed video", { media_product_type: "FEED" }),
  ];
}

const scenarios = new Map<string, Scenario>();
const codes = new Map<string, string>();
let current = "default";

function scenario(name: string): Scenario {
  let found = scenarios.get(name);
  if (!found) {
    const seed = [...name].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 1_000_000, 7);
    const id = `1784${String(seed).padStart(6, "0")}`;
    found = { accounts: [{ id, username: `sample.${name}`.slice(0, 30) }], media: sampleMedia(id), failure: "none" };
    scenarios.set(name, found);
  }
  return found;
}

function send(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}
const graphError = (response: ServerResponse, code: number, message: string, status = 400) =>
  send(response, status, { error: { message, type: "OAuthException", code, fbtrace_id: "fake" } });

createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://localhost:${port}`);

  // Test controls: choose a scenario, change its media, or make it fail.
  if (url.pathname === "/__control" && request.method === "POST") {
    let raw = "";
    for await (const chunk of request) raw += chunk;
    const body = JSON.parse(raw) as { scenario: string; add?: Media[]; remove?: string[]; failure?: string; accounts?: Scenario["accounts"] };
    current = body.scenario;
    const target = scenario(current);
    if (body.add) target.media.push(...body.add);
    if (body.remove) target.media = target.media.filter((item) => !body.remove?.includes(item.id ?? ""));
    if (body.failure !== undefined) target.failure = body.failure;
    if (body.accounts) target.accounts = body.accounts;
    return send(response, 200, target);
  }

  if (url.pathname === "/dialog/oauth") {
    const redirect = url.searchParams.get("redirect_uri") ?? "";
    const state = url.searchParams.get("state") ?? "";
    const problems = ["client_id", "config_id", "redirect_uri", "state"].filter((name) => !url.searchParams.get(name));
    if (url.searchParams.get("response_type") !== "code") problems.push("response_type");
    if (url.searchParams.has("scope")) problems.push("scope must not be sent with config_id");
    if (problems.length > 0) return send(response, 400, { problems });
    const code = `code-${Math.random().toString(36).slice(2)}`;
    codes.set(code, current);
    const allow = new URL(redirect);
    allow.searchParams.set("code", code);
    allow.searchParams.set("state", state);
    const cancel = new URL(redirect);
    cancel.searchParams.set("error", "access_denied");
    cancel.searchParams.set("error_reason", "user_denied");
    cancel.searchParams.set("state", state);
    const escape = (value: URL) => value.toString().replaceAll("&", "&amp;");
    response.writeHead(200, { "content-type": "text/html" });
    return response.end(
      `<!doctype html><title>Pretend Meta</title><body style="font:18px system-ui;padding:48px"><h1>Pretend Meta login</h1><p><a href="${escape(allow)}">Allow</a> &nbsp; <a href="${escape(cancel)}">Cancel</a></p>`,
    );
  }

  const [, version, ...path] = url.pathname.split("/");
  if (!/^v\d+\.\d+$/.test(version ?? "")) return send(response, 404, {});
  const route = path.join("/");

  if (route === "oauth/access_token") {
    const name = codes.get(url.searchParams.get("code") ?? "");
    codes.delete(url.searchParams.get("code") ?? "");
    if (!name || !url.searchParams.get("client_secret") || !url.searchParams.get("redirect_uri")) {
      return graphError(response, 100, "This authorization code has been used.");
    }
    return send(response, 200, { access_token: `fake-token-${name}`, token_type: "bearer" });
  }

  const token = request.headers.authorization?.replace("Bearer fake-token-", "");
  if (!token || !url.searchParams.get("appsecret_proof")) return graphError(response, 190, "Invalid token");
  const data = scenario(token);
  if (data.failure === "revoked") return graphError(response, 190, "Revoked");
  if (data.failure === "limited") return graphError(response, 4, "Too many calls");
  if (data.failure === "down") return graphError(response, 2, "Service temporarily unavailable", 503);

  if (route === "me") return send(response, 200, { client_business_id: `77${data.accounts[0]?.id ?? 0}`, id: `88${data.accounts[0]?.id ?? 0}` });
  if (route === "me/assigned_instagram_accounts") return send(response, 200, { data: data.accounts, paging: { cursors: { before: "a", after: "b" } } });
  if (data.accounts.some((account) => route === `${account.id}/media`)) {
    if (data.failure === "permission") return graphError(response, 10, "Permission denied", 403);
    const sorted = [...data.media].sort((a, b) => (b.timestamp ?? "").localeCompare(a.timestamp ?? ""));
    const start = Number(url.searchParams.get("after")?.slice(1) ?? 0);
    const end = Math.min(start + Number(url.searchParams.get("limit") ?? 25), sorted.length);
    return send(response, 200, {
      data: sorted.slice(start, end),
      paging: { cursors: { before: `p${start}`, after: `p${end}` }, ...(end < sorted.length ? { next: "https://graph.facebook.com/next" } : {}) },
    });
  }
  return graphError(response, 100, `Unsupported request: ${route}`);
}).listen(port, () => console.log(`Pretend Meta is on http://localhost:${port}`));

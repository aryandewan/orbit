import { createGraphClient } from "@/features/integrations/instagram/graph";

export type FakeMedia = {
  id: string;
  caption?: string;
  media_type: string;
  media_product_type?: string;
  thumbnail_url?: string;
  permalink: string;
  timestamp: string;
};

let next = 0;
/** A post in the exact shape the live API returned, with invented content. */
export function post(day: number, caption: string | undefined, extra: Partial<FakeMedia> = {}): FakeMedia {
  next += 1;
  const id = extra.id ?? `1800${String(Date.now()).slice(-6)}${String(next).padStart(6, "0")}`;
  return {
    id,
    ...(caption === undefined ? {} : { caption }),
    media_type: "VIDEO",
    media_product_type: "REELS",
    thumbnail_url: `https://scontent.cdninstagram.com/v/${id}.jpg?oe=1`,
    permalink: `https://www.instagram.com/reel/${id}/`,
    timestamp: new Date(Date.UTC(2026, 5, 1 + day, 12)).toISOString().replace(".000Z", "+0000"),
    ...extra,
  };
}

export const graphConfig = {
  appId: "1000",
  appSecret: "test-app-secret-value",
  loginConfigId: "2000",
  version: "v27.0",
  redirectUri: "http://localhost:3000/api/integrations/instagram/callback",
};

/** Stands in for graph.facebook.com below the real client, so parsing is tested too. */
export function fakeMeta(accountId: string, media: FakeMedia[]) {
  const state = {
    media,
    requests: [] as URL[],
    authorization: [] as Array<string | null>,
    fail: null as null | ((url: URL, call: number) => Response | null),
    headers: {} as Record<string, string>,
  };
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...state.headers } });

  const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    state.requests.push(url);
    state.authorization.push(new Headers(init?.headers).get("authorization"));
    const failure = state.fail?.(url, state.requests.length);
    if (failure) return failure;
    if (url.pathname !== `/v27.0/${accountId}/media`) return json({ error: { code: 100, message: "Unknown path" } }, 400);

    const sorted = [...state.media].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    const limit = Number(url.searchParams.get("limit"));
    const after = url.searchParams.get("after");
    const start = after ? Number(after.slice(1)) : 0;
    const end = Math.min(start + limit, sorted.length);
    return json({
      data: sorted.slice(start, end),
      paging: {
        cursors: { before: `c${start}`, after: `c${end}` },
        ...(end < sorted.length ? { next: `https://graph.facebook.com/v27.0/x?access_token=leak&after=c${end}` } : {}),
      },
    });
  }) as typeof fetch;

  return Object.assign(state, { graph: createGraphClient(graphConfig, fetcher), json });
}

export const metaError = (code: number, status = 400, subcode?: number) =>
  new Response(JSON.stringify({ error: { message: "x", type: "OAuthException", code, error_subcode: subcode } }), {
    status,
  });

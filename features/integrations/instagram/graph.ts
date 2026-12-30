import "server-only";
import { z } from "zod";
import { hmacHex } from "@/lib/security/crypto";
import { classifyGraphError, GraphError } from "./errors";
import { readUsage, type Usage } from "./usage";

/**
 * The only place Orbit talks to Meta. Unified Login uses graph.facebook.com
 * and the Meta app's own id and secret.
 *
 * Orbit reads the account's id, username and Reels. There is deliberately no
 * method here that touches messages, comments, publishing or insights.
 */
const GRAPH_ORIGIN = "https://graph.facebook.com";
const LOGIN_ORIGIN = "https://www.facebook.com";
const TIMEOUT_MS = 15_000;

/** The page size confirmed to work against the live API. */
export const MEDIA_PAGE_SIZE = 25;
const MEDIA_FIELDS = "id,caption,media_type,media_product_type,thumbnail_url,permalink,timestamp";

export type GraphConfig = {
  appId: string;
  appSecret: string;
  loginConfigId: string;
  version: string;
  redirectUri: string;
  /** Tests only. See META_FAKE_ORIGIN. */
  fakeOrigin?: string;
};

const id = z.string().regex(/^\d{1,40}$/);

const tokenSchema = z.object({
  access_token: z.string().min(10).max(4096),
  expires_in: z.number().positive().optional(),
});
const identitySchema = z.object({ id: z.string().max(64), client_business_id: z.string().max(64).optional() });
const pagingSchema = z
  .object({
    next: z.string().optional(),
    cursors: z.object({ after: z.string().max(2000).optional() }).optional(),
  })
  .optional();
const accountsSchema = z.object({
  data: z.array(z.object({ id, username: z.string().min(1).max(64) })),
  paging: pagingSchema,
});
const mediaPageSchema = z.object({ data: z.array(z.unknown()), paging: pagingSchema });

export type AccessToken = { value: string; expiresAt: Date | null };
export type InstagramAccount = { id: string; username: string };
export type MediaPage = { items: unknown[]; nextCursor: string | null; usage: Usage };

export type GraphClient = ReturnType<typeof createGraphClient>;

export function createGraphClient(config: GraphConfig, fetcher: typeof fetch = fetch) {
  async function get<T>(
    path: string,
    schema: z.ZodType<T>,
    params: Record<string, string>,
    token?: string,
  ): Promise<{ body: T; usage: Usage }> {
    const url = new URL(`/${config.version}/${path}`, config.fakeOrigin ?? GRAPH_ORIGIN);
    for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
    // Proves the call comes from Orbit's server, not from a leaked token.
    if (token) url.searchParams.set("appsecret_proof", hmacHex(token, config.appSecret));

    let response: Response;
    try {
      response = await fetcher(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        signal: AbortSignal.timeout(TIMEOUT_MS),
        redirect: "error",
        cache: "no-store",
      });
    } catch {
      // The original error can carry the URL, which may hold a secret.
      throw new GraphError("transient", "network");
    }

    const usage = readUsage(response.headers);
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok || (body && typeof body === "object" && "error" in body)) {
      throw classifyGraphError(response.status, body, usage.retryAfterSeconds);
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) throw new GraphError("unexpected", "bad_response");
    return { body: parsed.data, usage };
  }

  return {
    /** Permissions come from the login configuration, so no `scope` is sent. */
    loginUrl(state: string): string {
      const url = new URL("/dialog/oauth", config.fakeOrigin ?? LOGIN_ORIGIN);
      url.searchParams.set("client_id", config.appId);
      url.searchParams.set("config_id", config.loginConfigId);
      url.searchParams.set("redirect_uri", config.redirectUri);
      url.searchParams.set("response_type", "code");
      url.searchParams.set("prompt", "login");
      url.searchParams.set("state", state);
      return url.toString();
    },

    async exchangeCode(code: string): Promise<AccessToken> {
      const { body } = await get("oauth/access_token", tokenSchema, {
        client_id: config.appId,
        client_secret: config.appSecret,
        redirect_uri: config.redirectUri,
        code,
      });
      return {
        value: body.access_token,
        expiresAt: body.expires_in ? new Date(Date.now() + body.expires_in * 1000) : null,
      };
    },

    async identity(token: string): Promise<{ subjectId: string; businessId: string | null }> {
      const { body } = await get("me", identitySchema, { fields: "client_business_id" }, token);
      return { subjectId: body.id, businessId: body.client_business_id ?? null };
    },

    async accounts(token: string): Promise<InstagramAccount[]> {
      const { body } = await get(
        "me/assigned_instagram_accounts",
        accountsSchema,
        { fields: "id,username", limit: "25" },
        token,
      );
      return body.data;
    },

    async mediaPage(token: string, accountId: string, cursor: string | null, limit = MEDIA_PAGE_SIZE): Promise<MediaPage> {
      const { body, usage } = await get(
        `${encodeURIComponent(accountId)}/media`,
        mediaPageSchema,
        { fields: MEDIA_FIELDS, limit: String(limit), ...(cursor ? { after: cursor } : {}) },
        token,
      );
      const after = body.paging?.cursors?.after ?? null;
      // Meta sends an `after` cursor on the last page too. Without `next`
      // there is nothing behind it. The `next` URL itself is never followed:
      // it carries the access token.
      const nextCursor = body.paging?.next && body.data.length > 0 && after !== cursor ? after : null;
      return { items: body.data, nextCursor, usage };
    },
  };
}

/**
 * Every way a call to Meta can go wrong, reduced to what Orbit should do next.
 * Codes: https://developers.facebook.com/docs/graph-api/guides/error-handling
 */
export type GraphErrorKind =
  | "rate_limited" // wait, then carry on
  | "transient" // try again soon
  | "auth" // the creator has to reconnect
  | "permission" // connected, but Reels weren't shared
  | "bad_cursor" // start the pass again
  | "unexpected";

export class GraphError extends Error {
  constructor(
    readonly kind: GraphErrorKind,
    /** Safe to store and log: numbers and short words only. */
    readonly code: string,
    readonly retryAfterSeconds: number | null = null,
  ) {
    super(`Meta request failed (${kind}, ${code})`);
    this.name = "GraphError";
  }
}

const RATE_LIMIT_CODES = new Set([4, 17, 32, 341, 368, 613, 80002]);
const TRANSIENT_CODES = new Set([1, 2]);
const AUTH_CODES = new Set([102, 190]);

export function classifyGraphError(
  status: number,
  body: unknown,
  retryAfterSeconds: number | null,
): GraphError {
  const error =
    body && typeof body === "object" && "error" in body && body.error && typeof body.error === "object"
      ? (body.error as Record<string, unknown>)
      : {};
  const code = typeof error.code === "number" ? error.code : null;
  const subcode = typeof error.error_subcode === "number" ? error.error_subcode : null;
  const label = code === null ? `http_${status}` : subcode === null ? `${code}` : `${code}.${subcode}`;

  if (code !== null) {
    if (RATE_LIMIT_CODES.has(code)) return new GraphError("rate_limited", label, retryAfterSeconds);
    if (AUTH_CODES.has(code)) return new GraphError("auth", label);
    if (code === 3 || code === 10 || (code >= 200 && code <= 299)) return new GraphError("permission", label);
    if (TRANSIENT_CODES.has(code)) return new GraphError("transient", label);
    if (code === 100 && typeof error.message === "string" && /cursor|after/i.test(error.message)) {
      return new GraphError("bad_cursor", label);
    }
  }
  if (status === 429) return new GraphError("rate_limited", label, retryAfterSeconds);
  if (status >= 500) return new GraphError("transient", label);
  if (status === 401) return new GraphError("auth", label);
  return new GraphError("unexpected", label);
}

import "server-only";
import { appHost } from "@/config/site";
import { errorName, log } from "@/lib/log";
import { clientIp, pseudonym } from "@/lib/security/request";
import type { createAdminClient } from "@/lib/supabase/admin";
import type { EventKind, InviteKind, VisitEvent } from "./events";

const MINUTE = 60_000;
/** The same person doing the same thing again inside this time counts once. */
const window: Record<EventKind | InviteKind, number> = {
  profile_view: 30 * MINUTE,
  journey_view: 30 * MINUTE,
  episode_open: 30 * MINUTE,
  widget_click: MINUTE,
  journey_widget_click: MINUTE,
  episode_outbound: MINUTE,
  invite_seen: 30 * MINUTE,
  invite_tapped: MINUTE,
};

const bots = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|headless|lighthouse|monitor|curl|wget|python|axios|node-fetch/i;

export const looksAutomated = (userAgent: string | null) => !userAgent || bots.test(userAgent);

/** "https://www.instagram.com/p/x" becomes "instagram.com". Orbit's own pages don't count. */
export function referrerHost(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const { protocol, host, hostname } = new URL(value);
    if ((protocol !== "https:" && protocol !== "http:") || host === appHost()) return null;
    return hostname.replace(/^(?:www|l|lm|m)\./, "").slice(0, 120) || null;
  } catch {
    return null;
  }
}

/**
 * The key that spots repeats is a keyed hash of the address, browser, action
 * and time slot. It can't be turned back into a person, and because the slot
 * is part of it, two visits on different days can't be linked.
 */
export function dedupeKey(event: VisitEvent, headers: Headers, now: number): string {
  return pseudonym(
    "event",
    clientIp(headers),
    headers.get("user-agent") ?? "",
    event.u,
    event.kind,
    event.w ?? "",
    event.t ?? "",
    event.j ?? "",
    event.m ?? "",
    event.v ?? "",
    String(Math.floor(now / window[event.kind])),
  );
}

// The generated types say "string", but the function takes null for "not given".
const orNull = (value: string | null | undefined) => (value ?? null) as string;

export async function recordEvent(
  admin: ReturnType<typeof createAdminClient>,
  event: VisitEvent,
  { headers, viewer, now }: { headers: Headers; viewer: string | null; now: number },
): Promise<boolean> {
  if (event.kind === "invite_seen" || event.kind === "invite_tapped") {
    // Someone signed in isn't being invited to anything new.
    if (viewer || !event.v) return false;
    const { data, error } = await admin.rpc("record_invite_event", {
      p_username: event.u,
      p_kind: event.kind,
      p_via: event.v,
      p_journey_id: orNull(event.j),
      p_dedupe_key: dedupeKey(event, headers, now),
    });
    return counted(data, error);
  }
  const { data, error } = await admin.rpc("record_public_event", {
    p_username: event.u,
    p_kind: event.kind,
    p_widget_id: orNull(event.w),
    p_target: orNull(event.t),
    p_journey_id: orNull(event.j),
    p_media_id: orNull(event.m),
    p_referrer_host: orNull(referrerHost(event.r)),
    p_dedupe_key: dedupeKey(event, headers, now),
    p_viewer: orNull(viewer),
  });
  return counted(data, error);
}

function counted(data: boolean | null, error: unknown): boolean {
  if (error) {
    log("warn", "analytics.dropped", { code: errorName(error) });
    return false;
  }
  return data === true;
}

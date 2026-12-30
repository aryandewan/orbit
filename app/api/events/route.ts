import { after, type NextRequest } from "next/server";
import { eventSchema } from "@/features/analytics/events";
import { looksAutomated, recordEvent } from "@/features/analytics/record";
import { getUser } from "@/features/auth/session";
import { allowByIp } from "@/lib/security/request";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Counts visits and taps. The answer is always empty, so a page can't learn
 * whether an address exists or a journey is private by asking here.
 */
export async function POST(request: NextRequest) {
  const done = new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  if (request.headers.get("sec-fetch-site") !== "same-origin") return done;
  if (looksAutomated(request.headers.get("user-agent"))) return done;

  const body = await request.text();
  if (body.length > 2000) return done;
  const parsed = eventSchema.safeParse(json(body));
  if (!parsed.success || !(await allowByIp("events"))) return done;

  const user = await getUser();
  const { headers } = request;
  after(() => recordEvent(createAdminClient(), parsed.data, { headers, viewer: user?.id ?? null, now: Date.now() }));
  return done;
}

function json(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

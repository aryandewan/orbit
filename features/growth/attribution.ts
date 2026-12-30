import "server-only";
import { z } from "zod";
import { getUser } from "@/features/auth/session";
import { getPublicJourney, getPublicProfile } from "@/features/profiles/queries";
import { errorName, log } from "@/lib/log";
import { createAdminClient } from "@/lib/supabase/admin";
import type { createSessionClient } from "@/lib/supabase/server";
import { vias, type Source } from "./link";
import { readSource } from "./source";

type Db = Awaited<ReturnType<typeof createSessionClient>>;

/**
 * The source in a link, if it can count at all. Someone signed in already has
 * an account, so whatever they do next isn't a new creator arriving.
 */
export async function countableSource(value: unknown): Promise<Source | null> {
  const source = readSource(value);
  return source && !(await getUser()) ? source : null;
}

/**
 * Keeps where a new account came from, on the server and with the account. The
 * link in the email often opens in another browser, where nothing kept on this
 * device would arrive. It never throws: signing up matters more than counting.
 */
export async function rememberSource(userId: string, source: Source | null): Promise<void> {
  if (!source) return;
  try {
    const { error } = await createAdminClient().rpc("record_acquisition", {
      p_profile_id: userId,
      p_from: source.from,
      p_via: source.via,
      // The generated types say "string", but the function takes null for "none".
      p_journey: (source.journey ?? null) as string,
    });
    if (error) log("warn", "growth.source_dropped", { code: errorName(error) });
  } catch (error) {
    log("warn", "growth.source_dropped", { code: errorName(error) });
  }
}

/** The way back and one line for the sign-up screen. Null when the link names nothing real. */
export async function describeSource(source: Source | null): Promise<{ href: string; back: string; lead: string } | null> {
  if (!source) return null;
  try {
    if (source.via !== "page" && source.journey) {
      const journey = await getPublicJourney(source.from, source.journey);
      if (journey && journey.episodes.length > 0) {
        return {
          href: `/${source.from}/journey/${source.journey}`,
          back: `Back to ${journey.title}`,
          lead: "Your own journeys will live here, in order.",
        };
      }
    }
    const profile = await getPublicProfile(source.from);
    if (!profile) return null;
    return {
      href: `/${source.from}`,
      back: `Back to ${profile.content.displayName || source.from}’s page`,
      lead: "Your links, photos and journeys will live here.",
    };
  } catch (error) {
    log("warn", "growth.source_unread", { code: errorName(error) });
    return null;
  }
}

const ownSource = z.object({ via: z.enum(vias), page: z.string().nullable(), at: z.string() }).nullable();

/** Where the signed-in person came from. Null for someone who found Orbit by themselves. */
export async function loadOwnSource(db: Db): Promise<z.infer<typeof ownSource>> {
  const { data, error } = await db.rpc("my_source");
  if (error) log("warn", "growth.source_unread", { code: errorName(error) });
  return ownSource.catch(null).parse(data ?? null);
}

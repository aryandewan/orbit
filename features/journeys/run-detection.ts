import "server-only";
import { fetchAll } from "@/lib/supabase/fetch-all";
import type { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database";
import { assignToJourneys } from "./detection/assign";
import { detectSeries } from "./detection/engine";
import { markerFor } from "./detection/match";
import { signatureSchema } from "./detection/signature";
import type { DetectableReel } from "./detection/types";

type Admin = ReturnType<typeof createAdminClient>;

export type DetectionOutcome = {
  episodesAdded: number;
  suggestionsAdded: number;
  candidatesOpen: number;
  numbersChanged: number;
};

/**
 * Loads an account's Reels, runs the engine, and saves the result in one
 * transaction. Safe to run any number of times: creator decisions are read
 * first and the database refuses to overwrite them.
 */
export async function runDetection(
  admin: Admin,
  account: { id: string; profileId: string; autoAdd: boolean; suggest: boolean },
): Promise<DetectionOutcome> {
  const [media, journeys, links, candidates, candidateMedia] = await Promise.all([
    fetchAll((from, to) =>
      admin
        .from("media_items")
        .select("id, provider_media_id, caption, published_at")
        .eq("connected_account_id", account.id)
        .eq("import_status", "imported")
        .eq("is_hidden", false)
        .order("id")
        .range(from, to),
    ),
    fetchAll((from, to) =>
      admin
        .from("journeys")
        .select("id, signature, auto_add")
        .eq("connected_account_id", account.id)
        .order("id")
        .range(from, to),
    ),
    fetchAll((from, to) =>
      admin
        .from("journey_media")
        .select("journey_id, media_id, status, decided_by, episode_label, episode_number, number_source")
        .eq("profile_id", account.profileId)
        .order("journey_id")
        .order("media_id")
        .range(from, to),
    ),
    fetchAll((from, to) =>
      admin
        .from("journey_candidates")
        .select("id, status")
        .eq("connected_account_id", account.id)
        .order("id")
        .range(from, to),
    ),
    fetchAll((from, to) =>
      admin
        .from("journey_candidate_media")
        .select("candidate_id, media_id")
        .eq("profile_id", account.profileId)
        .order("candidate_id")
        .order("media_id")
        .range(from, to),
    ),
  ]);

  const reels = new Map<string, DetectableReel>(
    media.map((row) => [
      row.id,
      { id: row.id, sourceId: row.provider_media_id, caption: row.caption, publishedAt: row.published_at },
    ]),
  );
  const included = new Set(links.filter((link) => link.status === "included").map((link) => link.media_id));
  const free = [...reels.values()].filter((reel) => !included.has(reel.id));

  const matchable = journeys.flatMap((journey) => {
    const signature = signatureSchema.safeParse(journey.signature);
    if (!signature.success) return [];
    const own = links.filter((link) => link.journey_id === journey.id);
    return {
      id: journey.id,
      signature: signature.data,
      autoAdd: journey.auto_add && account.autoAdd,
      anchors: own
        .filter((link) => link.status === "included")
        .flatMap((link) => {
          const reel = reels.get(link.media_id);
          return reel ? [{ publishedAt: reel.publishedAt, number: link.episode_number }] : [];
        }),
      settled: new Set(own.filter((link) => link.decided_by === "creator").map((link) => link.media_id)),
    };
  });

  const assignments = assignToJourneys(free, matchable);

  // A caption edited on Instagram can change a number Orbit read from it.
  const signatures = new Map(matchable.map((journey) => [journey.id, journey.signature]));
  const numbers = links.flatMap((link) => {
    const reel = reels.get(link.media_id);
    const signature = signatures.get(link.journey_id);
    if (!reel || !signature || link.number_source !== "caption" || link.status === "rejected") return [];
    const marker = markerFor(reel.caption, signature.label);
    if ((marker?.number ?? null) === link.episode_number) return [];
    return {
      journey_id: link.journey_id,
      media_id: link.media_id,
      episode_label: marker?.label ?? null,
      episode_number: marker?.number ?? null,
    };
  });

  const placed = new Set([
    ...assignments.map((assignment) => assignment.mediaId),
    ...links.filter((link) => link.status === "suggested").map((link) => link.media_id),
  ]);
  const dismissed = candidates
    .filter((candidate) => candidate.status === "dismissed")
    .map((candidate) => new Set(candidateMedia.filter((row) => row.candidate_id === candidate.id).map((row) => row.media_id)));

  const series = account.suggest
    ? detectSeries(free.filter((reel) => !placed.has(reel.id))).filter((found) => {
        // New evidence can shift a series' key a little. If most of it is
        // something the creator already turned down, it stays turned down.
        const overlap = (group: Set<string>) => found.reels.filter((reel) => group.has(reel.id)).length;
        return !dismissed.some((group) => overlap(group) / found.reels.length > 0.5);
      })
    : [];

  const { data, error } = await admin
    .rpc("apply_detection", {
      p_account_id: account.id,
      p_additions: assignments.map(({ journeyId, mediaId, status, match }) => ({
        journey_id: journeyId,
        media_id: mediaId,
        status,
        confidence: match.confidence,
        reasons: match.reasons,
        episode_label: match.marker?.label ?? null,
        episode_number: match.marker?.number ?? null,
      })) as Json,
      p_numbers: numbers as Json,
      p_candidates: series.map((found) => ({
        series_key: found.signature.key,
        title: found.title,
        signature: found.signature,
        confidence: found.confidence,
        reasons: found.reasons,
        media: found.reels.map((reel) => ({
          media_id: reel.id,
          bucket: reel.verdict,
          confidence: reel.confidence,
          reasons: reel.reasons,
          episode_label: reel.marker?.label ?? null,
          episode_number: reel.marker?.number ?? null,
        })),
      })) as unknown as Json,
    })
    .single();
  if (error) throw Object.assign(new Error("Could not save detection results"), { code: error.code });

  return {
    episodesAdded: data.episodes_added ?? 0,
    suggestionsAdded: data.suggestions_added ?? 0,
    candidatesOpen: data.candidates_open ?? 0,
    numbersChanged: numbers.length,
  };
}

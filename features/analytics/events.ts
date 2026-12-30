import { z } from "zod";
import { vias } from "@/features/growth/link";

export const eventKinds = [
  "profile_view",
  "widget_click",
  "journey_view",
  "journey_widget_click",
  "episode_open",
  "episode_outbound",
] as const;
export type EventKind = (typeof eventKinds)[number];

/** Orbit's own invitation. Counted apart, and never shown to the creator: see docs/growth.md. */
export const inviteKinds = ["invite_seen", "invite_tapped"] as const;
export type InviteKind = (typeof inviteKinds)[number];

/** What a visitor's browser reports. Short names keep the beacon small. */
export const eventSchema = z.object({
  u: z.string().min(1).max(40),
  kind: z.enum([...eventKinds, ...inviteKinds]),
  w: z.uuid().optional(),
  t: z.string().max(64).optional(),
  j: z.uuid().optional(),
  m: z.uuid().optional(),
  r: z.string().max(500).optional(),
  /** Which invitation it was. Only for the two above. */
  v: z.enum(vias).optional(),
});
export type VisitEvent = z.infer<typeof eventSchema>;

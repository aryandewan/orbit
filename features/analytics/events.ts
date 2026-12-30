import { z } from "zod";

export const eventKinds = [
  "profile_view",
  "widget_click",
  "journey_view",
  "journey_widget_click",
  "episode_open",
  "episode_outbound",
] as const;
export type EventKind = (typeof eventKinds)[number];

/** What a visitor's browser reports. Short names keep the beacon small. */
export const eventSchema = z.object({
  u: z.string().min(1).max(40),
  kind: z.enum(eventKinds),
  w: z.uuid().optional(),
  t: z.string().max(64).optional(),
  j: z.uuid().optional(),
  m: z.uuid().optional(),
  r: z.string().max(500).optional(),
});
export type VisitEvent = z.infer<typeof eventSchema>;

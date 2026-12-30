import { z } from "zod";
import { picturePathSchema, readWidgets, widgetsSchema, type Widget } from "@/features/widgets/schemas";
import { lookIds } from "./looks/looks";

export const appearanceSchema = z.object({
  look: z.enum(lookIds).catch("plain"),
  /** A wide picture for the looks built around one. */
  picture: picturePathSchema.nullable().catch(null).default(null),
});
export type Appearance = z.infer<typeof appearanceSchema>;

export const displayNameSchema = z.string().trim().max(60, "Keep your name under 60 characters.");
export const bioSchema = z.string().trim().max(200, "Keep it under 200 characters.");

/** Everything a page is made of. The editor, the preview and visitors share it. */
export type PageContent = {
  displayName: string;
  bio: string;
  avatarPath: string | null;
  appearance: Appearance;
  widgets: Widget[];
};

export const pageContentSchema = z.object({
  displayName: displayNameSchema,
  bio: bioSchema,
  avatarPath: picturePathSchema.nullable(),
  appearance: z.object({ look: z.enum(lookIds), picture: picturePathSchema.nullable() }),
  widgets: widgetsSchema,
});

const publishedSchema = z.object({
  displayName: z.string().catch(""),
  bio: z.string().catch(""),
  avatarPath: picturePathSchema.nullable().catch(null),
  appearance: appearanceSchema.catch({ look: "plain", picture: null }),
  widgets: z.unknown().transform(readWidgets),
});

export function readPublished(document: unknown): PageContent | null {
  const parsed = publishedSchema.safeParse(document);
  return parsed.success ? parsed.data : null;
}

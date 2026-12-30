import { z } from "zod";
import { httpUrlSchema } from "@/lib/security/urls";

/**
 * What can be on a page. Drafts are saved while someone is still typing, so
 * unfinished widgets are valid here and `isReady` in the registry decides
 * whether visitors get to see them.
 */
const line = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters.`);
const words = (max: number) =>
  z
    .string()
    .max(max, `Keep it under ${max} characters.`)
    .transform((value) => value.replace(/\r\n?/g, "\n").trim());
const optionalUrl = z.union([z.literal(""), httpUrlSchema]);

/** A picture in the `page-images` bucket: `<owner>/<file>`. */
export const picturePathSchema = z
  .string()
  .regex(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/[0-9a-f-]{36}\.(?:webp|jpg|png)$/);

export const layoutSchema = z.object({ width: z.enum(["half", "full"]) });
export type Layout = z.infer<typeof layoutSchema>;

export const linkItemSchema = z.object({
  id: z.string().min(1).max(40),
  url: httpUrlSchema,
  title: line(60),
  note: line(60),
});
export type LinkItem = z.infer<typeof linkItemSchema>;

export const configSchemas = {
  link: z.object({ url: optionalUrl, title: line(60), note: line(60) }),
  social: z.object({ url: optionalUrl, title: line(60), note: line(60) }),
  text: z.object({ heading: line(80), body: words(1200) }),
  image: z.object({
    path: picturePathSchema.nullable(),
    alt: line(200),
    caption: line(120),
    url: optionalUrl,
  }),
  video: z.object({ url: optionalUrl, title: line(100) }),
  project: z.object({
    title: line(80),
    summary: words(300),
    year: line(20),
    path: picturePathSchema.nullable(),
    alt: line(200),
    url: optionalUrl,
  }),
  links: z.object({ display: z.enum(["tiles", "icons", "list"]), items: z.array(linkItemSchema).max(24) }),
  contact: z.object({
    heading: line(80),
    email: z.union([z.literal(""), z.email("That doesn't look like an email address.").max(254)]),
    phone: z.union([z.literal(""), z.string().trim().regex(/^\+?[\d\s().-]{5,24}$/, "That doesn't look like a phone number.")]),
    place: line(80),
    note: line(160),
  }),
  journey: z.object({
    style: z.enum(["strip", "fan", "latest", "list"]),
    count: z.number().int().min(2).max(6),
    numbers: z.boolean(),
    dates: z.boolean(),
    fromStart: z.boolean(),
  }),
} as const;

export type WidgetType = keyof typeof configSchemas;
export type WidgetConfig<T extends WidgetType> = z.infer<(typeof configSchemas)[T]>;
export type JourneyStyle = WidgetConfig<"journey">["style"];

const common = { id: z.uuid(), layout: layoutSchema, isVisible: z.boolean() };
const plain = <T extends Exclude<WidgetType, "journey">>(type: T) =>
  z.object({ ...common, type: z.literal(type), config: configSchemas[type], journeyId: z.null() });

export const widgetSchema = z.discriminatedUnion("type", [
  plain("link"),
  plain("social"),
  plain("text"),
  plain("image"),
  plain("video"),
  plain("project"),
  plain("links"),
  plain("contact"),
  z.object({ ...common, type: z.literal("journey"), config: configSchemas.journey, journeyId: z.uuid() }),
]);

export type Widget<T extends WidgetType = WidgetType> = Extract<z.infer<typeof widgetSchema>, { type: T }>;

export const MAX_WIDGETS = 60;
export const widgetsSchema = z
  .array(widgetSchema)
  .max(MAX_WIDGETS, "That's as much as one page can hold.")
  .refine((widgets) => new Set(widgets.map((widget) => widget.id)).size === widgets.length, "Two widgets share an id.");

/**
 * Reads widgets back from the database. A row that no longer matches (after a
 * schema change, say) is dropped, so one bad widget can't take a page down.
 */
export function readWidgets(value: unknown): Widget[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const parsed = widgetSchema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });
}

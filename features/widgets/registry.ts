import {
  AtSign, BriefcaseBusiness, Clapperboard, Image as ImageIcon, LayoutGrid, Link2, Mail, Play, Type, type LucideIcon,
} from "lucide-react";
import { displayHost } from "@/lib/security/urls";
import { platformOf } from "./platforms";
import { configSchemas, type Layout, type Widget, type WidgetConfig, type WidgetType } from "./schemas";

/**
 * Everything Orbit knows about a widget type except how it looks. The public
 * renderer lives in `renderers`, the settings form in `editors`; both are
 * records over WidgetType, so TypeScript refuses a type with a missing half.
 * They are separate files so that visitors never download the editor.
 */
export type WidgetDefinition<T extends WidgetType> = {
  /** Shown in "Add something". */
  name: string;
  hint: string;
  icon: LucideIcon;
  schema: (typeof configSchemas)[T];
  defaults: WidgetConfig<T>;
  widths: readonly Layout["width"][];
  /** The line under the name in the list of things on the page. */
  describe: (config: WidgetConfig<T>) => string;
  /** False while something needed is missing. Visitors don't see it until then. */
  isReady: (config: WidgetConfig<T>) => boolean;
};

const both = ["half", "full"] as const;
const full = ["full"] as const;

export const registry: { [T in WidgetType]: WidgetDefinition<T> } = {
  links: {
    name: "Links",
    hint: "Your accounts and anywhere else",
    icon: LayoutGrid,
    schema: configSchemas.links,
    defaults: { display: "tiles", items: [] },
    widths: full,
    describe: ({ items, display }) =>
      items.length === 0
        ? "No links yet"
        : `${items.length} ${items.length === 1 ? "link" : "links"}, shown as ${{ tiles: "tiles", icons: "icons", list: "a list" }[display]}`,
    isReady: ({ items }) => items.length > 0,
  },
  journey: {
    name: "Journey",
    hint: "Reels that belong together, in order",
    icon: Clapperboard,
    schema: configSchemas.journey,
    defaults: { style: "strip", count: 4, numbers: true, dates: false, fromStart: false },
    widths: both,
    describe: ({ style }) => `Journey, shown as ${{ strip: "a strip", fan: "a fan", latest: "the latest", list: "a list" }[style]}`,
    isReady: () => true,
  },
  link: {
    name: "One link",
    hint: "A single button to somewhere",
    icon: Link2,
    schema: configSchemas.link,
    defaults: { url: "", title: "", note: "" },
    widths: both,
    describe: ({ url }) => (url ? displayHost(url) : "No address yet"),
    isReady: ({ url }) => url !== "",
  },
  social: {
    name: "One account",
    hint: "Instagram, YouTube, X and more",
    icon: AtSign,
    schema: configSchemas.social,
    defaults: { url: "", title: "", note: "" },
    widths: both,
    describe: ({ url, title, note }) => [title, note].filter(Boolean).join(" ") || (url ? displayHost(url) : "No account yet"),
    isReady: ({ url }) => url !== "" && platformOf(url) !== null,
  },
  project: {
    name: "Project",
    hint: "Something you made, with a picture",
    icon: BriefcaseBusiness,
    schema: configSchemas.project,
    defaults: { title: "", summary: "", year: "", path: null, alt: "", url: "" },
    widths: both,
    describe: ({ title, year }) => (title ? ["Project", year].filter(Boolean).join(", ") : "No title yet"),
    isReady: ({ title }) => title !== "",
  },
  image: {
    name: "Picture",
    hint: "One picture and a caption",
    icon: ImageIcon,
    schema: configSchemas.image,
    defaults: { path: null, alt: "", caption: "", url: "" },
    widths: both,
    describe: ({ path, caption, alt }) => (path ? caption || alt || "No caption" : "No picture yet"),
    isReady: ({ path }) => path !== null,
  },
  video: {
    name: "Video",
    hint: "Plays on your page",
    icon: Play,
    schema: configSchemas.video,
    defaults: { url: "", title: "" },
    widths: both,
    describe: ({ url }) => (url ? displayHost(url) : "No video yet"),
    isReady: ({ url }) => url !== "",
  },
  text: {
    name: "Words",
    hint: "A line or two",
    icon: Type,
    schema: configSchemas.text,
    defaults: { heading: "", body: "" },
    widths: both,
    describe: ({ heading, body }) => body.split("\n")[0] || (heading ? "Only a heading" : "Nothing written yet"),
    isReady: ({ heading, body }) => heading !== "" || body !== "",
  },
  contact: {
    name: "Contact",
    hint: "Email, phone, where you are",
    icon: Mail,
    schema: configSchemas.contact,
    defaults: { heading: "Get in touch", email: "", phone: "", place: "", note: "" },
    widths: both,
    describe: ({ email, phone, place }) => email || phone || place || "Nothing added yet",
    isReady: ({ email, phone, place }) => email !== "" || phone !== "" || place !== "",
  },
};

export const widgetTypes = Object.keys(registry) as WidgetType[];

export function definitionOf<T extends WidgetType>(type: T): WidgetDefinition<T> {
  return registry[type];
}

export const isReady = (widget: Widget): boolean =>
  (registry[widget.type] as WidgetDefinition<WidgetType>).isReady(widget.config as never);
export const describe = (widget: Widget): string =>
  (registry[widget.type] as WidgetDefinition<WidgetType>).describe(widget.config as never);

type NewWidget = { [T in WidgetType]: { type: T } & (T extends "journey" ? { journeyId: string } : { journeyId?: null }) }[WidgetType];

/** A fresh widget with its defaults. The id is made by the caller's browser. */
export function createWidget(input: NewWidget, id: string = crypto.randomUUID()): Widget {
  const { defaults, widths } = registry[input.type];
  return {
    id,
    type: input.type,
    layout: { width: widths.includes("full" as never) ? "full" : widths[0] },
    isVisible: true,
    config: structuredClone(defaults),
    journeyId: input.type === "journey" ? input.journeyId : null,
  } as Widget;
}

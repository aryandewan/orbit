import { displayHost } from "@/lib/security/urls";
import type { Widget } from "@/features/widgets/schemas";
import { registry } from "@/features/widgets/registry";

export type Tapped = { label: string; taps: number };

/** Gives taps the name the creator knows them by. */
export function nameTaps(
  taps: readonly { widgetId: string; target: string | null; clicks: number }[],
  widgets: readonly Widget[],
  journeyTitles: Readonly<Record<string, string>>,
): Tapped[] {
  const totals = new Map<string, number>();
  for (const tap of taps) {
    const widget = widgets.find((item) => item.id === tap.widgetId);
    const label = widget ? labelOf(widget, tap.target, journeyTitles) : "Something no longer on your page";
    totals.set(label, (totals.get(label) ?? 0) + tap.clicks);
  }
  return [...totals].map(([label, count]) => ({ label, taps: count })).sort((a, b) => b.taps - a.taps);
}

function labelOf(widget: Widget, target: string | null, journeyTitles: Readonly<Record<string, string>>): string {
  const fallback = registry[widget.type].name;
  switch (widget.type) {
    case "links": {
      const item = widget.config.items.find((entry) => entry.id === target);
      return item ? item.title || displayHost(item.url) : "A link you took off";
    }
    case "link":
    case "social":
      return widget.config.title || displayHost(widget.config.url) || fallback;
    case "journey":
      return journeyTitles[widget.journeyId] ?? fallback;
    case "project":
    case "video":
      return widget.config.title || fallback;
    case "image":
      return widget.config.caption || fallback;
    case "contact":
      return target === "phone" ? "Phone number" : "Email address";
    default:
      return fallback;
  }
}

const known: ReadonlyArray<[RegExp, string]> = [
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)(google|bing|duckduckgo|yahoo|ecosia)\.[a-z.]+$/, "Search"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube"],
  [/(^|\.)tiktok\.com$/, "TikTok"],
  [/(^|\.)(facebook\.com|fb\.com)$/, "Facebook"],
  [/(^|\.)(twitter\.com|x\.com|t\.co)$/, "X"],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, "LinkedIn"],
];

/** Where visits came from, in words. Hosts nobody would recognise stay hosts. */
export function nameSources(referrers: readonly { host: string | null; views: number }[]): { label: string; views: number }[] {
  const totals = new Map<string, number>();
  for (const { host, views } of referrers) {
    const label = host === null ? "Typed, saved or an app" : (known.find(([pattern]) => pattern.test(host))?.[1] ?? host);
    totals.set(label, (totals.get(label) ?? 0) + views);
  }
  return [...totals].map(([label, views]) => ({ label, views })).sort((a, b) => b.views - a.views);
}

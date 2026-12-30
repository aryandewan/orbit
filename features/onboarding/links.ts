import { accountUrl, platformOf, platforms, spotLink, type Platform } from "@/features/widgets/platforms";
import { createWidget } from "@/features/widgets/registry";
import type { LinkItem, Widget } from "@/features/widgets/schemas";

export const accountFields = ["instagram", "youtube", "x", "linkedin"] as const;
export type AccountField = (typeof accountFields)[number];

export type LinkForm = {
  accounts: Record<AccountField, string>;
  own: { id: string; text: string }[];
};

type Problems = { accounts: Partial<Record<AccountField, string>>; own: Record<string, string> };

/** Reads the form back out of a saved page, for people who left halfway. */
export function formFrom(widgets: readonly Widget[], instagramUsername: string | null): LinkForm {
  const items = widgets.find((widget): widget is Widget<"links"> => widget.type === "links")?.config.items ?? [];
  const accounts: LinkForm["accounts"] = { instagram: "", youtube: "", x: "", linkedin: "" };
  const own: LinkForm["own"] = [];
  for (const item of items) {
    const platform = platformOf(item.url) as Platform | null;
    if (platform && isField(platform) && !accounts[platform]) accounts[platform] = item.note;
    else own.push({ id: item.id, text: item.url });
  }
  if (!accounts.instagram && instagramUsername) accounts.instagram = `@${instagramUsername}`;
  return { accounts, own };
}

const isField = (platform: Platform): platform is AccountField => (accountFields as readonly Platform[]).includes(platform);

/** Everything that makes sense so far, and what doesn't. */
export function readForm(form: LinkForm): { items: LinkItem[]; problems: Problems } {
  const problems: Problems = { accounts: {}, own: {} };
  const items: LinkItem[] = [];
  for (const { id, text } of form.own) {
    if (!text.trim()) continue;
    const spotted = spotLink(text);
    if (spotted) items.push({ id, url: spotted.url, title: spotted.title, note: spotted.note });
    else problems.own[id] = "That doesn't look like a link. Try one with a dot in it.";
  }
  for (const field of accountFields) {
    const text = form.accounts[field];
    if (!text.trim()) continue;
    const url = accountUrl(field, text);
    const spotted = url ? spotLink(url) : null;
    if (spotted) items.push({ id: field, url: spotted.url, title: spotted.title, note: spotted.note });
    else problems.accounts[field] = `Type your name on ${platforms[field].name}, or paste the address of your page there.`;
  }
  return { items, problems };
}

/** Puts the links first on the page, in the widget that's there or a new one. */
export function withLinks(widgets: readonly Widget[], items: LinkItem[]): Widget[] {
  const existing = widgets.find((widget): widget is Widget<"links"> => widget.type === "links");
  if (existing) {
    return widgets.map((widget) => (widget === existing ? { ...existing, config: { ...existing.config, items } } : widget));
  }
  if (items.length === 0) return [...widgets];
  const created = createWidget({ type: "links" }) as Widget<"links">;
  return [{ ...created, config: { ...created.config, items } }, ...widgets];
}

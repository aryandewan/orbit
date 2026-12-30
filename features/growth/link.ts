/** Where on Orbit someone was when they decided to make a page of their own. */
export const vias = ["page", "journey", "episode"] as const;
export type Via = (typeof vias)[number];

/**
 * What travels in the link to sign-up: the names in the address the visitor
 * was already on, and nothing about the visitor. features/growth/source.ts
 * checks it. This file stays free of that, so public pages stay light.
 */
export type Source = { from: string; via: Via; journey?: string };

/** Puts a source into an address, always in the same order. */
export function withSource(path: string, source: Source | null): string {
  if (!source) return path;
  const params = new URLSearchParams({ from: source.from, via: source.via });
  if (source.journey) params.set("journey", source.journey);
  return `${path}${path.includes("?") ? "&" : "?"}${params}`;
}

/** What the current address says about where someone came from, unchecked. */
export function sourceHere(): Record<string, string> | undefined {
  const params = new URLSearchParams(window.location.search);
  return params.has("from") ? Object.fromEntries(params) : undefined;
}

import type { Visibility } from "./queries";

export const visibilityOptions: ReadonlyArray<{ value: Visibility; label: string; hint: string }> = [
  { value: "public", label: "On my page", hint: "Anyone who visits your page sees it." },
  { value: "link", label: "Link only", hint: "Only people you give the link to." },
  { value: "private", label: "Only me", hint: "Nobody else can open it." },
];

/** What happened after choosing "On my page". */
export function pageNote(page: "live" | "draft" | "failed" | null): string {
  if (page === "live") return "It’s on your page now.";
  if (page === "draft") return "It’s on your page. People see it once your changes are live.";
  if (page === "failed") return "Orbit couldn’t add it to your page. Add it from the Page screen.";
  return "";
}

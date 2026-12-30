import { displayHost, normalizeHttpUrl } from "@/lib/security/urls";

/** Accounts Orbit recognises from a pasted address. Everything else is a link. */
export const platforms = {
  instagram: { name: "Instagram", hosts: ["instagram.com"] },
  youtube: { name: "YouTube", hosts: ["youtube.com", "youtu.be"] },
  x: { name: "X", hosts: ["x.com", "twitter.com"] },
  linkedin: { name: "LinkedIn", hosts: ["linkedin.com"] },
  tiktok: { name: "TikTok", hosts: ["tiktok.com"] },
  github: { name: "GitHub", hosts: ["github.com"] },
  twitch: { name: "Twitch", hosts: ["twitch.tv"] },
  facebook: { name: "Facebook", hosts: ["facebook.com"] },
  spotify: { name: "Spotify", hosts: ["spotify.com"] },
  discord: { name: "Discord", hosts: ["discord.gg", "discord.com"] },
} as const;

export type Platform = keyof typeof platforms;

export type Spotted = { url: string; platform: Platform | null; title: string; note: string };

const PREFIXES = new Set(["in", "c", "channel", "user", "company", "add"]);

export function platformOf(url: string): Platform | null {
  const host = displayHost(url);
  for (const [key, { hosts }] of Object.entries(platforms)) {
    if (hosts.some((known) => host === known || host.endsWith(`.${known}`))) return key as Platform;
  }
  return null;
}

/** Turns whatever someone pasted into a link with a sensible name. */
export function spotLink(input: string): Spotted | null {
  const url = normalizeHttpUrl(input);
  if (!url) return null;
  const host = displayHost(url);
  const platform = platformOf(url);
  if (!platform) {
    const word = host.split(".")[0];
    return { url, platform, title: word.charAt(0).toUpperCase() + word.slice(1), note: host };
  }
  const path = decodeURIComponentSafe(new URL(url).pathname).split("/").filter(Boolean);
  const name = (PREFIXES.has(path[0]) ? path[1] : path[0]) ?? "";
  const note = !name ? host : platform === "linkedin" ? name : `@${name.replace(/^@/, "")}`;
  return { url, platform, title: platforms[platform].name, note: note.slice(0, 60) };
}

function decodeURIComponentSafe(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Accepts "kavya", "@kavya" or a full address, for the fields in onboarding. */
export function accountUrl(platform: "instagram" | "youtube" | "x" | "linkedin", input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  if (/[/.]/.test(value) && platformOf(normalizeHttpUrl(value) ?? "") === platform) return normalizeHttpUrl(value);
  const name = value.replace(/^@/, "");
  if (!/^[\p{L}\p{N}._-]{1,100}$/u.test(name)) return null;
  const base = {
    instagram: "https://www.instagram.com/",
    youtube: "https://www.youtube.com/@",
    x: "https://x.com/",
    linkedin: "https://www.linkedin.com/in/",
  }[platform];
  return `${base}${encodeURIComponent(name)}`;
}

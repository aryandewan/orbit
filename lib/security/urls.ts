import { z } from "zod";

/**
 * Links creators add to their pages. Orbit only ever puts these in an `href`;
 * it never fetches them from the server, so there is no SSRF surface here.
 */
export function normalizeHttpUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > 2000 || /[\u0000-\u0020\u007f]/.test(trimmed)) return null;
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^[^/]+\.[a-z]{2,}:\d+/i.test(trimmed);
  let url: URL;
  try {
    url = new URL(hasScheme ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  // user:pass@host is a phishing trick and never needed on a page.
  if (url.username || url.password) return null;
  if (!/\.[a-z0-9-]{2,}$/i.test(url.hostname)) return null;
  return url.toString();
}

export const httpUrlSchema = z.string().transform((value, ctx) => {
  const url = normalizeHttpUrl(value);
  if (!url) {
    ctx.addIssue({ code: "custom", message: "That doesn't look like a web address." });
    return z.NEVER;
  }
  return url;
});

/** "https://www.example.com/a" becomes "example.com". */
export function displayHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

const INSTAGRAM_HOSTS = new Set(["www.instagram.com", "instagram.com"]);
const COVER_HOSTS = /(?:^|\.)(?:cdninstagram\.com|fbcdn\.net)$/;

function httpsHost(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.hostname : null;
  } catch {
    return null;
  }
}

/** Imported metadata is untrusted, so a permalink must really be Instagram's. */
export function isInstagramPermalink(value: string | null | undefined): value is string {
  const host = httpsHost(value);
  return host !== null && INSTAGRAM_HOSTS.has(host);
}

/** Covers may only come from Meta's own image hosts. */
export function isInstagramCover(value: string | null | undefined): value is string {
  const host = httpsHost(value);
  return host !== null && COVER_HOSTS.test(host);
}

import { displayHost } from "@/lib/security/urls";

export type VideoEmbed = { provider: "YouTube" | "Vimeo" | "Instagram"; src: string; poster: string | null; portrait: boolean };

/**
 * Only these three can be embedded. The frame address is rebuilt from an id
 * that has been checked, so nothing a creator types reaches an iframe as is.
 */
export function videoEmbed(url: string): VideoEmbed | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const host = displayHost(url).replace(/^m\./, "");
  const path = parsed.pathname.split("/").filter(Boolean);

  if (host === "youtu.be" || host === "youtube.com" || host === "youtube-nocookie.com") {
    const short = ["shorts", "embed", "live"].includes(path[0]);
    const id = host === "youtu.be" ? path[0] : short ? path[1] : parsed.searchParams.get("v");
    if (!id || !/^[\w-]{11}$/.test(id)) return null;
    return {
      provider: "YouTube",
      src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`,
      poster: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      portrait: path[0] === "shorts",
    };
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const at = path.findIndex((part) => /^\d{5,}$/.test(part));
    if (at < 0) return null;
    const hash = path[at + 1] ?? parsed.searchParams.get("h");
    const key = hash && /^[a-f0-9]{6,}$/.test(hash) ? `&h=${hash}` : "";
    return { provider: "Vimeo", src: `https://player.vimeo.com/video/${path[at]}?autoplay=1&dnt=1${key}`, poster: null, portrait: false };
  }
  if (host === "instagram.com") {
    const at = path.findIndex((part) => ["reel", "reels", "p"].includes(part));
    const code = at < 0 ? undefined : path[at + 1];
    if (!code || !/^[\w-]{5,40}$/.test(code)) return null;
    return { provider: "Instagram", src: `https://www.instagram.com/${path[at] === "p" ? "p" : "reel"}/${code}/embed/`, poster: null, portrait: true };
  }
  return null;
}

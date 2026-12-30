/** Facts about Orbit that are safe to use anywhere, including the browser. */
export const site = {
  name: "Orbit",
  tagline: "Your digital world, in one place.",
  description:
    "Make one page for everything you do, and let your Instagram Reels sort themselves into journeys people can follow from the start.",
  /** Shown on the legal pages. Leave it empty until someone reads that inbox. */
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || null,
} as const;

/** Used in links and metadata. Never derived from request headers. */
export function appUrl(path = "/"): string {
  const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  return new URL(path, base).toString();
}

/** The host people see in their address, such as `orbit.me`. */
export function appHost(): string {
  return new URL(appUrl()).host;
}

/** A long host gets a line of its own above the name, so the name always has room. */
export const hasLongHost = () => appHost().length > 12;

import { appHost, hasLongHost } from "@/config/site";
import { withSource, type Source } from "./link";

/**
 * Who is looking at a public page. Pages are shared by everyone, so they're
 * sent with the words for a visitor, and the browser swaps them when it learns
 * that someone is signed in. It only ever learns about the person themselves.
 */
export type Viewer =
  | { state: "visitor" }
  /** Signed up, still setting up. The address is missing until they claim one. */
  | { state: "half"; username: string | null }
  /** Has a page: "noig" without Instagram, "page" with it. */
  | { state: "noig" | "page"; username: string; live: boolean };

export const VISITOR: Viewer = { state: "visitor" };
const EDITOR = "/dashboard/editor";

/** A long host would push the name off the line, so then the name stands alone. */
const addressOf = (username: string) => (hasLongHost() ? username : `${appHost()}/${username}`);

/** `address` is apart from the words, so a long one can be cut short by itself. */
export type FootWords = { line: string; address?: string; end?: string; action: string; href: string; invites: boolean };

/** The foot of a creator's page. */
export function footFor(viewer: Viewer, page: string): FootWords {
  if (viewer.state === "visitor") {
    const href = withSource("/signup", { from: page, via: "page" });
    return { line: "One page for everything you make.", action: "Create your own page", href, invites: true };
  }
  if (viewer.state === "half") {
    const words = viewer.username ? { line: "", address: addressOf(viewer.username), end: " is saved for you." } : { line: "Your page is started." };
    return { ...words, action: "Finish your page", href: "/onboarding", invites: false };
  }
  if (viewer.username === page) return { line: "This is what visitors see.", action: "Edit your page", href: EDITOR, invites: false };
  return {
    line: "Signed in as ",
    address: addressOf(viewer.username),
    end: ".",
    action: "Go to your page",
    href: viewer.live ? `/${viewer.username}` : EDITOR,
    invites: false,
  };
}

export type InviteWords = { title: string; text: string; action: string; href: string; invites: boolean };

/** The end of a journey. Null for someone who has all of this already. */
export function inviteFor(viewer: Viewer, source: Source): InviteWords | null {
  switch (viewer.state) {
    case "visitor":
      return {
        title: "Got a series of your own?",
        text: "If it’s on Instagram, Orbit puts it in order like this. You keep posting as usual.",
        action: "Start your own journey",
        href: withSource("/signup", source),
        invites: true,
      };
    case "half":
      return {
        title: viewer.username ? `${addressOf(viewer.username)} is saved for you` : "Your page is started",
        text: "Two short steps, then your series can sit in order like this one.",
        action: "Finish your page",
        href: "/onboarding",
        invites: false,
      };
    case "noig":
      if (viewer.username === source.from) return null;
      return {
        title: "Got a series of your own?",
        text: "Your page is ready for it. Orbit puts the episodes in order, like this.",
        action: "Connect Instagram",
        href: "/onboarding/instagram",
        invites: false,
      };
    case "page":
      return null;
  }
}

/** The extra link beside "Powered by Orbit", for creators reading a journey. */
export function journeysFor(viewer: Viewer, page: string, journeyId: string): { label: string; href: string } | null {
  if (viewer.state !== "page" && viewer.state !== "noig") return null;
  if (viewer.username === page) return { label: "Edit this journey", href: `/dashboard/journeys/${journeyId}` };
  return viewer.state === "page" ? { label: "Your journeys", href: "/dashboard/journeys" } : null;
}

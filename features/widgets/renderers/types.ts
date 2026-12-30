import type { JourneyShowcase } from "../journey-preview";

export type RenderContext = {
  username: string;
  look: string;
  /** Journeys this page may show, by id. Anything missing is simply not drawn. */
  journeys: Readonly<Record<string, JourneyShowcase>>;
  pictureUrl: (path: string) => string;
  /** The one link that gets the strong style: the first that isn't an account. */
  keyLink: string | null;
};

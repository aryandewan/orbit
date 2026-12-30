"use client";

import { useRef } from "react";
import type { Source, Via } from "../link";
import { inviteFor, journeysFor } from "../viewer";
import { ButtonLabel, OnwardLink, useSlow } from "./invite-link";
import { useInvitation, useVisit } from "./visiting";
import "./growth.css";

type Props = { username: string; slug: string; journeyId: string };

function useWords({ username, slug, journeyId }: Props, via: Via) {
  const { viewer } = useVisit();
  const source: Source = { from: username, via, journey: slug };
  const words = inviteFor(viewer, source);
  return { source, words, counts: words?.invites && { via, journeyId } };
}

/**
 * The end of a journey: an empty place where the reader's own first episode
 * would be. It comes after the last episode shown, never between them, and
 * leaves for creators who have journeys of their own.
 */
export function JourneyInvite({ unit, ...journey }: Props & { /** The journey's own word, such as "day". */ unit: string }) {
  const box = useRef<HTMLElement>(null);
  const { source, words, counts } = useWords(journey, "journey");
  useInvitation(box, source, journey.journeyId);
  const [slow, waiting] = useSlow();
  if (!words) return null;
  return (
    <section ref={box} className="iv" aria-label="Start your own">
      {/* The button beside it does the same, so this one is only for hands. */}
      <OnwardLink href={words.href} className="iv-p" tabIndex={-1} aria-hidden counts={counts}>
        <i />
        <b>
          <span>Your {unit} 1</span>
          <small>Today</small>
        </b>
        <p>Nothing here yet.</p>
        {waiting}
      </OnwardLink>
      <div className="iv-t">
        <h2>{words.title}</h2>
        <p>{words.text}</p>
        <OnwardLink href={words.href} className="gb" aria-busy={slow} counts={counts}>
          <ButtonLabel slow={slow}>{words.action}</ButtonLabel>
          {waiting}
        </OnwardLink>
      </div>
    </section>
  );
}

/** One line for someone who has reached the end of the last episode. */
export function EpisodeInvite(journey: Props) {
  const box = useRef<HTMLParagraphElement>(null);
  const { source, words, counts } = useWords(journey, "episode");
  useInvitation(box, source, journey.journeyId);
  if (!words) return null;
  return (
    <p ref={box} className="sd">
      Posting a series too?{" "}
      <OnwardLink href={words.href} counts={counts}>
        Start your own journey
      </OnwardLink>
    </p>
  );
}

/** For creators reading a journey: a way to their own. Visitors never see it. */
export function JourneysLink({ username, journeyId }: Pick<Props, "username" | "journeyId">) {
  const { viewer } = useVisit();
  const link = journeysFor(viewer, username, journeyId);
  return link ? <OnwardLink href={link.href}>{link.label}</OnwardLink> : null;
}

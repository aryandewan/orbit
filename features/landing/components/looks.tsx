"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { looks, type LookId } from "@/features/profiles/looks/looks";
import { useScrollProgress } from "../scroll";

const describe: Record<LookId, string> = {
  plain: "White, quiet, everything in view.",
  night: "One big photo and a dark page.",
  loud: "Huge type in full colour.",
  letter: "Reads like a note to a friend.",
  poster: "One picture, one big name.",
  index: "A tidy list of everything.",
  receipt: "Printed on very thin paper.",
  stickers: "Cut out and stuck on.",
  contactsheet: "Film strips and red pen.",
  departures: "A flap board for your journeys.",
  desktop: "Windows on an old computer.",
  notebook: "Handwritten and taped in.",
};

/** Kavya's page in every look. Scrolling goes through them, and so do the buttons. */
export function Looks() {
  const ref = useRef<HTMLElement>(null);
  const [chosen, setChosen] = useState(4);
  const goTo = useScrollProgress(ref, { start: "top top", end: "bottom bottom" }, (progress) =>
    setChosen(Math.min(looks.length - 1, Math.floor(progress * looks.length))),
  );

  const choose = (index: number) => {
    const next = (index + looks.length) % looks.length;
    if (!goTo((next + 0.5) / looks.length)) setChosen(next);
  };
  const look = looks[chosen];

  return (
    <section ref={ref} data-p="" className="pinned looks">
      <div className="held-still">
        <h2>One page, twelve looks</h2>
        <p className="lead">Swap the whole look in one tap. Your things stay where you put them.</p>
        <div className="fan" role="group" aria-label="Kavya’s page in twelve looks">
          {looks.map(({ id, name }, index) => (
            <button
              key={id}
              type="button"
              aria-pressed={index === chosen}
              aria-label={name}
              onClick={() => choose(index)}
            >
              <Image src={`/samples/look-${id}.webp`} alt="" width={560} height={1212} sizes="340px" />
            </button>
          ))}
        </div>
        <div className="chosen">
          <button type="button" className="step-button" aria-label="Previous look" onClick={() => choose(chosen - 1)}>
            <ChevronLeft aria-hidden />
          </button>
          <p aria-live="polite">
            <b>{look.name}</b>
            {describe[look.id]}
          </p>
          <button type="button" className="step-button" aria-label="Next look" onClick={() => choose(chosen + 1)}>
            <ChevronRight aria-hidden />
          </button>
        </div>
      </div>
    </section>
  );
}

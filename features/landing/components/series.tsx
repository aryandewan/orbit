"use client";

import { useRef, useState, type CSSProperties } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { sceneReels } from "../reels";
import { useScrollProgress } from "../scroll";
import { Face, Pic } from "./pic";

/** `until` is where in the scroll the step ends, `at` is where its picture is at its clearest. */
const steps = [
  { title: "Mixed together", text: "Your Reels, the way they sit on Instagram now.", until: 0.13, at: 0.05 },
  { title: "Spotted", text: "Orbit reads your captions and finds the ones that belong together.", until: 0.43, at: 0.3 },
  { title: "In order", text: "First to latest, as a journey on your page. You say yes first.", until: 0.83, at: 0.79 },
  { title: "Up to date", text: "Post the next one on Instagram and it joins by itself.", until: Infinity, at: 1 },
] as const;
const last = steps.length - 1;

const spot = (name: string, [left, top]: readonly [number, number]) => ({ [`--${name}x`]: left, [`--${name}y`]: top });

export function Series() {
  const ref = useRef<HTMLElement>(null);
  const [step, setStep] = useState(last);
  const goTo = useScrollProgress(ref, { start: "top top", end: "bottom bottom" }, (progress) =>
    setStep(steps.findIndex(({ until }) => progress < until)),
  );

  const choose = (index: number) => {
    const next = Math.max(0, Math.min(last, index));
    if (goTo(steps[next].at)) return;
    ref.current?.style.setProperty("--p", String(steps[next].at));
    setStep(next);
  };

  return (
    <section ref={ref} data-p="" className="pinned series">
      <div className="held-still">
        <h2>Post a series, get a journey</h2>
        <p className="lead">
          Connect Instagram if you like. Orbit does the sorting, and there’s nothing to upload twice.
        </p>
        <div className="scene-width">
          <div
            className="scene"
            role="img"
            aria-label="A phone full of mixed Reels. Seven of them belong to a series called Sixty mornings, and move out into a journey in order."
          >
            <div className="phone">
              <Face n={0} />
              <p>
                <b>Kavya’s Reels</b>
                70 on Instagram
              </p>
            </div>
            <div className="journey">
              <p className="name">Sixty mornings</p>
              <p className="total">{step === last ? "25 episodes" : "24 episodes"}</p>
              {Array.from({ length: 8 }, (_, index) => (
                <i
                  key={index}
                  className={index === 7 ? "next" : undefined}
                  style={{ "--j": index % 4, "--r": Math.floor(index / 4) } as CSSProperties}
                >
                  {index === 7 ? "Day 25" : null}
                </i>
              ))}
            </div>
            {sceneReels.map(({ image, from, phoneFrom, episode }) => (
              <div
                key={image}
                className={episode ? (episode.joinsLate ? "cover episode joins" : "cover episode") : "cover"}
                style={
                  {
                    ...spot("g", from),
                    ...spot("pg", phoneFrom),
                    ...(episode ? { "--k": episode.order, ...spot("b", episode.to), ...spot("pb", episode.phoneTo) } : {}),
                  } as CSSProperties
                }
              >
                <Pic name={image} sizes="(max-width: 760px) 22vw, 180px" />
                {episode ? <b className={episode.joinsLate ? "newest" : undefined}>{episode.label}</b> : null}
              </div>
            ))}
          </div>
        </div>
        <ol className="steps">
          {steps.map(({ title, text }, index) => (
            <li key={title} data-on={index === step || undefined}>
              <button type="button" aria-current={index === step ? "step" : undefined} onClick={() => choose(index)}>
                <b>{title}</b>
                <span>{text}</span>
              </button>
            </li>
          ))}
        </ol>
        <div className="step-buttons">
          <button type="button" className="step-button" aria-label="Previous step" onClick={() => choose(step - 1)}>
            <ChevronLeft aria-hidden />
          </button>
          <button type="button" className="step-button" aria-label="Next step" onClick={() => choose(step + 1)}>
            <ChevronRight aria-hidden />
          </button>
        </div>
      </div>
    </section>
  );
}

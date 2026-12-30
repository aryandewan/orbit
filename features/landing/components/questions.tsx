import type { CSSProperties } from "react";
import { Settles } from "../scroll";

const questions = [
  {
    q: "Can I use Orbit without Instagram?",
    a: "Yes. You get the same page, looks and widgets. The only thing you miss is journeys, because those are made from Reels.",
  },
  {
    q: "Do I have to upload my Reels again?",
    a: "No. Orbit reads them from Instagram and links back to them. You post once, where you already post.",
  },
  {
    q: "Which Instagram accounts work?",
    a: "Creator and business accounts. Instagram doesn’t let other apps read personal ones. You can switch for free in the Instagram app, but a private account becomes public.",
  },
  {
    q: "What if it groups the wrong Reels?",
    a: "Take them out, or add the ones it missed. Orbit remembers, so the same Reel won’t come back.",
  },
  {
    q: "Can I keep some Reels off my page?",
    a: "Yes. Hide a single Reel, a whole journey, or both. Hidden things stay on your Instagram exactly as they were.",
  },
  {
    q: "What happens if I disconnect?",
    a: "You choose. Leave your journeys up as they are, or take them down with the connection.",
  },
];

export function Questions() {
  return (
    <section className="part questions">
      <h2>Questions</h2>
      <Settles from={95} to={40}>
        {questions.map(({ q, a }, index) => (
          <details key={q} open={index === 0} style={{ "--i": index } as CSSProperties}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </Settles>
    </section>
  );
}

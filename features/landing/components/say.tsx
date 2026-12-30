import type { CSSProperties, ReactNode } from "react";
import { appHost } from "@/config/site";
import { Settles } from "../scroll";
import { Pic } from "./pic";

const order = (index: number) => ({ "--i": index }) as CSSProperties;

const sample = `${appHost()}/kavya`;

const words: ReactNode[] = [
  "Put",
  "your",
  <>
    <span className="bit arrow">
      <svg viewBox="0 0 24 24" aria-hidden>
        <path d="M7 17L17 7M8 7h9v9" />
      </svg>
    </span>
    links,
  </>,
  <>
    <span className="bit">
      <Pic name="lake.jpg" sizes="64px" />
    </span>
    photos,
  </>,
  <>
    <span className="bit wide">
      <Pic name="dunes.jpg" sizes="100px" />
      <span className="play" />
    </span>
    videos,
  </>,
  <>
    <span className="bit">
      <Pic name="tins-close.svg" sizes="64px" />
    </span>
    projects
  </>,
  "and",
  <>
    <span className="bit covers">
      {["m10", "m9", "m12"].map((name) => (
        <span key={name}>
          <Pic name={`${name}.webp`} sizes="36px" />
        </span>
      ))}
    </span>
    journeys
  </>,
  "on",
  "one",
  "page.",
];

const promises: { title: string; text: string; picture: ReactNode }[] = [
  {
    title: "Arrange it",
    text: "Move and resize anything, on a computer or a phone.",
    picture: (
      <div className="held">
        <Pic name="mist.jpg" sizes="150px" />
        <svg viewBox="0 0 24 24">
          <path d="M5 3l14 8-6 1.6L10 19z" fill="#111" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      </div>
    ),
  },
  {
    title: "Make it yours",
    text: "Pick one of twelve looks, and change it whenever you like.",
    picture: ["var(--font-sans)", "var(--ff-serif)", "var(--ff-gothic)", "var(--ff-mono)"].map((font, index) => (
      <span key={font} className="aa" style={{ "--j": index, fontFamily: font } as CSSProperties}>
        Aa
      </span>
    )),
  },
  {
    title: "Share one link",
    text: "Put it in your bio. It keeps itself up to date.",
    picture: (
      <span className="link" style={{ "--letters": sample.length } as CSSProperties}>
        {sample}
      </span>
    ),
  },
];

export function Say() {
  return (
    <section className="part">
      <Settles as="h2" from={82} to={28} className="say">
        {words.map((word, index) => (
          <span key={index}>
            <span className="word" style={order(index)}>
              {word}
            </span>{" "}
          </span>
        ))}
      </Settles>
      <Settles as="ul" from={95} to={50} className="promises">
        {promises.map((promise, index) => (
          <li key={promise.title} style={order(index)}>
            <div className="shown" aria-hidden>
              {promise.picture}
            </div>
            <h3>{promise.title}</h3>
            <p>{promise.text}</p>
          </li>
        ))}
      </Settles>
    </section>
  );
}

import type { CSSProperties } from "react";
import { GoArrow, PlatformIcon } from "@/features/widgets/renderers/icons";
import { platforms, type Platform } from "@/features/widgets/platforms";
import { pieces, type Piece } from "../pieces";
import { Assembles } from "../scroll";
import { HeroClaim } from "./claim";
import { Person, Pic } from "./pic";

const names = (prefix: string, values: readonly number[]) =>
  Object.fromEntries(values.map((value, index) => [`--${prefix}${index}`, value]));

/** The boxes on the empty page that the pieces land in. */
const boxes = pieces.filter((piece) => piece.kind !== "face" && piece.kind !== "link" && piece.kind !== "account");

function Inside({ piece }: { piece: Piece }) {
  switch (piece.kind) {
    case "face":
      return <Person n={0} />;
    case "project":
      return (
        <>
          <Pic eager name={piece.image!} sizes="(max-width: 620px) 90vw, 420px" className="object-[50%_72%]" />
          <b>{piece.label}</b>
        </>
      );
    case "photo":
      return <Pic eager name={piece.image!} sizes="(max-width: 620px) 44vw, 200px" />;
    case "video":
      return (
        <>
          <Pic eager name={piece.image!} sizes="(max-width: 620px) 44vw, 200px" className="object-[70%_50%]" />
          <span className="play" />
        </>
      );
    case "link":
      return (
        <>
          {piece.label}
          <GoArrow />
        </>
      );
    case "account": {
      const platform = piece.label as Platform;
      return (
        <>
          <PlatformIcon platform={platform} />
          <span>{platforms[platform].name}</span>
        </>
      );
    }
    default:
      return (
        <>
          <Pic
            eager
            name={piece.image!}
            sizes="(max-width: 620px) 21vw, 96px"
            className={piece.kind === "label" ? "object-[50%_78%]" : undefined}
          />
          <b className={piece.label === "Day 24" ? "newest" : undefined}>{piece.label}</b>
        </>
      );
  }
}

export function Hero() {
  return (
    <section className="pt-7 text-center nav:px-10 nav:pt-11">
      <h1 className="relative z-5 px-3 text-[13.2vw] leading-[1.02] font-medium tracking-[-0.045em] min-[621px]:text-[clamp(48px,7.1vw,104px)]">
        Your digital world, <br />
        in one place
      </h1>
      <p className="relative z-5 mx-auto mt-[18px] max-w-[35em] px-5 text-[18px] text-balance text-muted-foreground nav:mt-6 nav:max-w-[min(35em,54vw)] nav:px-0 nav:text-[20px] min-[1101px]:max-w-[35em]">
        One page for your links, projects and everything you make. Post a series on Instagram, and Orbit lines that up
        too, first episode to latest.
      </p>
      <HeroClaim />
      <Assembles label="Kavya Menon’s Orbit page: links, a project, a photo, a video, and two journeys called Sixty mornings and A label a week">
        <div className="sheet">
          {boxes.map((box, index) => (
            <i key={index} style={names("a", box.at) as CSSProperties} />
          ))}
          <div className="sheet-text who">
            <p className="name">Kavya Menon</p>
            <p>I design packaging in Kochi. This year I’m also learning to run.</p>
          </div>
          <div className="sheet-text run first">
            <b>Sixty mornings</b>
            <span>24 episodes</span>
          </div>
          <div className="sheet-text run second">
            <b>A label a week</b>
            <span>9 episodes</span>
          </div>
        </div>
        {pieces.map((piece, index) => (
          <div
            key={index}
            className="piece"
            data-kind={piece.kind}
            data-main={piece.label === "Order the tins" || undefined}
            data-late={piece.late || undefined}
            data-phone={piece.phone ? undefined : "off"}
            style={
              {
                "--k": index,
                "--d": piece.delay,
                ...names("a", piece.at),
                ...names("f", piece.from),
                ...(piece.phone ? { ...names("pa", piece.phone.at), ...names("pf", piece.phone.from) } : {}),
              } as CSSProperties
            }
          >
            <span>
              <Inside piece={piece} />
            </span>
          </div>
        ))}
      </Assembles>
    </section>
  );
}

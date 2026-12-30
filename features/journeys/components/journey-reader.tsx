"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { track } from "@/features/analytics/track";
import type { Episode } from "@/features/widgets/journey-preview";
import { Cover } from "@/features/widgets/renderers/cover";
import { videoEmbed } from "@/features/widgets/video";

const PAGE = 12;
const short = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const long = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const nameOf = (episode: Episode) => episode.name ?? (episode.line || "Untitled Reel");

type Props = { username: string; journeyId: string; episodes: Episode[]; meta: string; title: string };

/** Episodes in order, and one opened on top. The address keeps the open one. */
export function JourneyReader({ username, journeyId, episodes, meta, title }: Props) {
  const asked = useSearchParams().get("e");
  const [latestFirst, setLatestFirst] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const position = episodes.findIndex((episode) => episode.id === asked);
  const newest = episodes.reduce<Episode | null>((a, b) => (a && Date.parse(a.publishedAt) >= Date.parse(b.publishedAt) ? a : b), null);
  const list = latestFirst ? [...episodes].reverse() : episodes;

  // Someone arriving on a shared episode never clicked it here, so count it.
  const arrived = useRef(asked);
  useEffect(() => {
    if (arrived.current) track({ u: username, kind: "episode_open", j: journeyId, m: arrived.current });
    arrived.current = null;
  }, [username, journeyId]);

  const show = (id: string | null, replace = false) => {
    const address = id ? `?e=${id}` : window.location.pathname;
    window.history[replace ? "replaceState" : "pushState"](null, "", address);
  };
  const order = (next: boolean) => {
    setLatestFirst(next);
    setShown(PAGE);
  };

  return (
    <>
      <div className="jh">
        <h1>{title}</h1>
        <p>{meta}</p>
        {episodes.length > 1 ? (
          <div className="jo" role="group" aria-label="Order">
            <button type="button" className="pb" aria-pressed={!latestFirst} onClick={() => order(false)}>
              From the start
            </button>
            <button type="button" className="pb" aria-pressed={latestFirst} onClick={() => order(true)}>
              Latest first
            </button>
          </div>
        ) : null}
      </div>
      <ol className="jg">
        {list.slice(0, shown).map((episode, index) => (
          <li key={episode.id}>
            <a
              href={`?e=${episode.id}`}
              data-ev="episode_open"
              data-j={journeyId}
              data-m={episode.id}
              onClick={(event: MouseEvent) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                show(episode.id);
              }}
            >
              <Cover url={episode.coverUrl} mark={episode.number === null ? "" : String(episode.number)} eager={index < 4} />
              <b>
                <span className={episode.id === newest?.id ? "nw" : undefined}>{nameOf(episode)}</span>
                <time dateTime={episode.publishedAt}>{short.format(new Date(episode.publishedAt))}</time>
              </b>
              {episode.name && episode.line ? <p>{episode.line}</p> : null}
            </a>
          </li>
        ))}
      </ol>
      {shown < list.length ? (
        <div className="jm">
          <button type="button" className="pb" onClick={() => setShown((now) => now + PAGE)}>
            Show the next {Math.min(PAGE, list.length - shown)}
          </button>
        </div>
      ) : null}
      <EpisodeDialog
        episode={position === -1 ? null : episodes[position]}
        previous={episodes[position - 1] ?? null}
        next={position === -1 ? null : (episodes[position + 1] ?? null)}
        journeyId={journeyId}
        onShow={(id) => show(id, true)}
        onClose={() => show(null)}
      />
    </>
  );
}

function EpisodeDialog({
  episode,
  previous,
  next,
  journeyId,
  onShow,
  onClose,
}: {
  episode: Episode | null;
  previous: Episode | null;
  next: Episode | null;
  journeyId: string;
  onShow: (id: string) => void;
  onClose: () => void;
}) {
  // The browser's own dialog brings the focus trap, Escape and focus return.
  const dialog = useRef<HTMLDialogElement>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const open = episode !== null;
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  const embed = episode ? videoEmbed(episode.permalink) : null;
  const step = (label: string, target: Episode | null) => (
    <button
      type="button"
      className="pb"
      disabled={!target}
      onClick={() => target && onShow(target.id)}
      data-ev={target ? "episode_open" : undefined}
      data-j={journeyId}
      data-m={target?.id}
    >
      {label}
    </button>
  );
  return (
    <dialog
      ref={dialog}
      className="ov"
      aria-labelledby="episode-name"
      onClose={() => {
        setPlaying(null);
        if (open) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft" && previous) onShow(previous.id);
        if (event.key === "ArrowRight" && next) onShow(next.id);
      }}
    >
      {episode ? (
        <div className="ob">
          {embed && playing === episode.id ? (
            <iframe
              className="oe"
              src={embed.src}
              title={`${nameOf(episode)} on Instagram`}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
            />
          ) : (
            <Cover key={episode.id} url={episode.coverUrl} mark={episode.number === null ? "" : String(episode.number)} eager />
          )}
          <div>
            <h2 id="episode-name">{nameOf(episode)}</h2>
            {episode.name && episode.line ? <p>{episode.line}</p> : null}
            <small>
              <time dateTime={episode.publishedAt}>{long.format(new Date(episode.publishedAt))}</time>
            </small>
            <div className="oa">
              <a
                className="pb k"
                href={episode.permalink}
                rel="nofollow ugc noopener"
                data-ev="episode_outbound"
                data-j={journeyId}
                data-m={episode.id}
              >
                Watch on Instagram
              </a>
              {embed && playing !== episode.id ? (
                <button type="button" className="pb" onClick={() => setPlaying(episode.id)}>
                  Play it here
                </button>
              ) : null}
            </div>
            <nav aria-label="Episodes">
              {step("Previous", previous)}
              {step("Next", next)}
              <button type="button" className="pb" onClick={() => dialog.current?.close()}>
                Close
              </button>
            </nav>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}

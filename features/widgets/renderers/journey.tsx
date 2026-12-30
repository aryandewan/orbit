import Link from "next/link";
import { pickEpisodes, type Episode, type JourneyShowcase } from "../journey-preview";
import type { WidgetConfig } from "../schemas";
import { Cover } from "./cover";

const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export function JourneyBlock({
  config,
  journey,
  username,
  look,
  widgetId,
}: {
  config: WidgetConfig<"journey">;
  journey: JourneyShowcase;
  username: string;
  look: string;
  widgetId: string;
}) {
  const total = journey.episodes.length;
  const shown = pickEpisodes(journey.episodes, config);
  const newest = journey.episodes[total - 1]?.id;
  const href = `/${username}/journey/${journey.slug}`;
  const board = look === "departures" && (config.style === "strip" || config.style === "list");
  return (
    <section className={`jr jr-${config.style}`} aria-label={journey.title}>
      <Link href={href} className="jr-top" prefetch={false} data-ev="journey_widget_click" data-w={widgetId} data-j={journey.id}>
        <h2>{journey.title}</h2>
        <span className="jr-n">
          <b>{total}</b> <span>{total === 1 ? "episode" : "episodes"}</span>
        </span>
      </Link>
      <ol className={board ? "jr-board" : "jr-eps"}>
        {(board ? [...shown].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)) : shown).map((episode) => (
          <li key={episode.id} className={episode.id === newest ? "ep ep-new" : "ep"}>
            <Link href={`${href}?e=${episode.id}`} prefetch={false} data-ev="journey_widget_click" data-w={widgetId} data-j={journey.id}>
              {board ? <BoardRow episode={episode} /> : <EpisodeCard episode={episode} config={config} />}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

function EpisodeCard({ episode, config }: { episode: Episode; config: WidgetConfig<"journey"> }) {
  return (
    <>
      <Cover url={episode.coverUrl} mark={episode.number === null ? "" : String(episode.number)} />
      <span className="ep-x">
        {config.numbers && episode.name ? <b>{episode.name}</b> : null}
        <span className="ep-l">{episode.line || (config.numbers && episode.name ? "" : "Untitled Reel")}</span>
        {config.dates ? <time dateTime={episode.publishedAt}>{dayMonth.format(new Date(episode.publishedAt))}</time> : null}
      </span>
    </>
  );
}

/** One line of a departures board, a flap per letter. */
function BoardRow({ episode }: { episode: Episode }) {
  const date = dayMonth.format(new Date(episode.publishedAt)).replace(" ", "").toUpperCase();
  return (
    <>
      <span className="sr-only">
        {[episode.name, episode.line, dayMonth.format(new Date(episode.publishedAt))].filter(Boolean).join(", ")}
      </span>
      <Flaps text={episode.number === null ? "" : String(episode.number)} size={2} className="fl-n" />
      <Flaps text={episode.line} size={20} />
      <Flaps text={date} size={5} className="fl-n" />
    </>
  );
}

function Flaps({ text, size, className = "" }: { text: string; size: number; className?: string }) {
  const cells = Array.from(text.toUpperCase().replace(/[^\p{L}\p{N} .,!?'&-]/gu, "")).slice(0, size);
  return (
    <span className={`fl ${className}`} aria-hidden>
      {Array.from({ length: size }, (_, i) => (
        <i key={i}>{cells[i] ?? ""}</i>
      ))}
    </span>
  );
}

import type { ReactNode } from "react";
import { displayHost } from "@/lib/security/urls";
import { isReady } from "../registry";
import type { Widget, WidgetType } from "../schemas";
import { videoEmbed } from "../video";
import { JourneyBlock } from "./journey";
import { Tile } from "./tile";
import type { RenderContext } from "./types";
import { VideoPlayer } from "./video";

type Renderer<T extends WidgetType> = (widget: Widget<T>, context: RenderContext) => ReactNode;

/** How each widget looks to visitors. The editor's preview uses the same ones. */
const renderers: { [T in WidgetType]: Renderer<T> } = {
  link: ({ id, config }, { keyLink }) => <Tile {...config} widgetId={id} strong={keyLink === id} />,

  social: ({ id, config }) => <Tile {...config} widgetId={id} />,

  links: ({ id, config }, { keyLink }) => (
    <nav className={`lnk lnk-${config.display}`} aria-label="Links">
      {config.items.map((item) => (
        <Tile key={item.id} {...item} widgetId={id} target={item.id} strong={keyLink === item.id} />
      ))}
    </nav>
  ),

  text: ({ config }) => (
    <section className="tx">
      {config.heading ? <h2>{config.heading}</h2> : null}
      {config.body ? <p>{config.body}</p> : null}
    </section>
  ),

  image: ({ id, config }, { pictureUrl }) => {
    if (!config.path) return null;
    const picture = <Picture src={pictureUrl(config.path)} alt={config.alt} />;
    return (
      <figure className="pic">
        {config.url ? (
          <a href={config.url} rel="nofollow ugc noopener" data-ev="widget_click" data-w={id} aria-label={config.alt || config.caption || displayHost(config.url)}>
            {picture}
          </a>
        ) : (
          picture
        )}
        {config.caption ? <figcaption>{config.caption}</figcaption> : null}
      </figure>
    );
  },

  video: ({ id, config }) => {
    const embed = videoEmbed(config.url);
    // A link keeps working for anything Orbit can't play itself.
    if (!embed) return <Tile url={config.url} title={config.title || "Watch the video"} note={displayHost(config.url)} widgetId={id} />;
    return <VideoPlayer embed={embed} title={config.title} widgetId={id} />;
  },

  project: ({ id, config }, { pictureUrl }) => {
    const body = (
      <>
        {config.path ? <Picture src={pictureUrl(config.path)} alt={config.alt} /> : null}
        <span className="prj-x">
          <span className="prj-t">
            <b>{config.title}</b>
            {config.year ? <small>{config.year}</small> : null}
          </span>
          {config.summary ? <span className="prj-s">{config.summary}</span> : null}
        </span>
      </>
    );
    return config.url ? (
      <a className="prj" href={config.url} rel="nofollow ugc noopener" data-ev="widget_click" data-w={id}>
        {body}
      </a>
    ) : (
      <div className="prj">{body}</div>
    );
  },

  contact: ({ id, config }) => (
    <section className="ctc">
      {config.heading ? <h2>{config.heading}</h2> : null}
      {config.note ? <p>{config.note}</p> : null}
      <address>
        {config.email ? (
          <a href={`mailto:${encodeURIComponent(config.email).replace("%40", "@")}`} data-ev="widget_click" data-w={id} data-t="email">
            {config.email}
          </a>
        ) : null}
        {config.phone ? (
          <a href={`tel:${config.phone.replace(/[^\d+]/g, "")}`} data-ev="widget_click" data-w={id} data-t="phone">
            {config.phone}
          </a>
        ) : null}
        {config.place ? <span>{config.place}</span> : null}
      </address>
    </section>
  ),

  journey: ({ id, config, journeyId }, { journeys, username, look }) => {
    const journey = journeys[journeyId];
    if (!journey || journey.episodes.length === 0) return null;
    return <JourneyBlock config={config} journey={journey} username={username} look={look} widgetId={id} />;
  },
};

function Picture({ src, alt }: { src: string; alt: string }) {
  // Pictures are resized in the browser before they are uploaded.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading="lazy" decoding="async" />;
}

/** Draws a widget, or nothing when it isn't finished or can't be shown. */
export function renderWidget(widget: Widget, context: RenderContext): ReactNode {
  if (!isReady(widget)) return null;
  return (renderers[widget.type] as Renderer<WidgetType>)(widget as never, context);
}

import type { CSSProperties, ReactNode } from "react";
import { pictureUrl } from "@/features/media/picture-url";
import type { JourneyShowcase } from "@/features/widgets/journey-preview";
import { platformOf } from "@/features/widgets/platforms";
import { registry } from "@/features/widgets/registry";
import { renderWidget } from "@/features/widgets/renderers";
import type { RenderContext } from "@/features/widgets/renderers/types";
import type { Widget } from "@/features/widgets/schemas";
import type { PageContent } from "../document";
import { lookFonts } from "../looks/fonts";
import { usesPicture } from "../looks/looks";
import "../looks/looks.css";

type Props = {
  username: string;
  address: string;
  content: PageContent;
  journeys: Readonly<Record<string, JourneyShowcase>>;
  /** Orbit's own foot. It comes after everything the creator added. */
  footer?: ReactNode;
  /** Set in the editor: links do nothing and blocks can be picked. */
  preview?: { selected?: string; heading?: "p"; /** Drawn, but not open to visitors yet. */ faded?: ReadonlySet<string> };
};

const LEADING = new Set(["link", "social", "links", "contact"]);

/** The first link that isn't an account gets the strong style. */
function keyLinkOf(widgets: readonly Widget[]): string | null {
  for (const widget of widgets) {
    if (widget.type === "link" && widget.config.url && !platformOf(widget.config.url)) return widget.id;
    if (widget.type === "links") {
      const own = widget.config.items.find((item) => !platformOf(item.url));
      if (own) return own.id;
    }
  }
  return null;
}

function barTitle(widget: Widget, journeys: Props["journeys"]): string {
  switch (widget.type) {
    case "journey":
      return journeys[widget.journeyId]?.title ?? "Journey";
    case "text":
    case "contact":
      return widget.config.heading || registry[widget.type].name;
    case "image":
      return widget.config.caption || "Picture";
    case "video":
    case "project":
      return widget.config.title || registry[widget.type].name;
    default:
      return registry[widget.type].name;
  }
}

/**
 * A creator's page. The public page, the editor's preview, the look picker and
 * the landing page all draw this one component, so what a creator sees while
 * editing is what visitors get.
 */
export function ProfilePage({ username, address, content, journeys, footer, preview }: Props) {
  const { displayName, bio, avatarPath, appearance, widgets } = content;
  const visible = widgets.filter((widget) => widget.isVisible);
  const context: RenderContext = {
    username,
    look: appearance.look,
    journeys,
    pictureUrl: (path) => (path.startsWith("/") ? path : pictureUrl(path)),
    keyLink: keyLinkOf(visible),
  };

  const blocks = visible.flatMap((widget) => {
    const body = renderWidget(widget, context);
    return body ? [{ widget, body }] : [];
  });
  // Links at the very top belong with the name: beside the page on a wide
  // screen, under the name on a phone. Reading order never changes.
  const split = blocks.findIndex(({ widget }) => !LEADING.has(widget.type));
  const lead = split === -1 ? blocks : blocks.slice(0, split);
  const rest = split === -1 ? [] : blocks.slice(split);

  const picturePath = appearance.picture ?? avatarPath;
  const picture = usesPicture(appearance.look) && picturePath ? context.pictureUrl(picturePath) : null;
  const name = displayName || "Your name";
  const words = name.split(/\s+/);
  const longest = Math.max(4, ...words.map((word) => Array.from(word).length));
  const Heading = preview?.heading ?? "h1";

  const renderBlock = ({ widget, body }: (typeof blocks)[number]) => (
    <div
      key={widget.id}
      className="bk"
      data-type={widget.type}
      data-width={widget.layout.width}
      data-bar={barTitle(widget, journeys)}
      {...(preview ? { "data-pick": widget.id, "data-on": preview.selected === widget.id || undefined, "data-faded": preview.faded?.has(widget.id) || undefined } : {})}
    >
      {preview ? (
        <div inert className="contents">
          {body}
        </div>
      ) : (
        body
      )}
    </div>
  );

  return (
    <div
      className={`lo lo-${appearance.look} ${lookFonts}`}
      data-picture={picture ? "" : undefined}
      style={{ "--len": longest, "--all": Math.max(4, Array.from(name).length) } as CSSProperties}
    >
      <div className="lo-in">
        <header
          className="lo-hd"
          data-bar={name}
          {...(preview ? { "data-pick": "you", "data-on": preview.selected === "you" || undefined } : {})}
        >
          {picture ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="lo-pic" src={picture} alt="" />
          ) : null}
          <span className="lo-av" aria-hidden>
            {avatarPath ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={context.pictureUrl(avatarPath)} alt="" />
            ) : (
              Array.from(name)[0]?.toUpperCase()
            )}
          </span>
          <div className="lo-id">
            <Heading className="lo-h1">
              {words.map((word, index) => (
                <span key={index}>{index < words.length - 1 ? `${word} ` : word}</span>
              ))}
            </Heading>
            {bio ? <p className="lo-bio">{bio}</p> : null}
          </div>
        </header>
        {lead.length > 0 ? <div className="lo-side">{lead.map(renderBlock)}</div> : null}
        {rest.length > 0 ? <div className="lo-main">{rest.map(renderBlock)}</div> : null}
        <div className="lo-ft">
          <p className="lo-code" aria-hidden>
            *{username.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 14)}*
          </p>
          <p>{address}</p>
        </div>
      </div>
      {footer}
    </div>
  );
}

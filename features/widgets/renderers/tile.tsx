import { displayHost } from "@/lib/security/urls";
import { platformOf } from "../platforms";
import { GoArrow, PlatformIcon } from "./icons";

/** One link. Creator links are never trusted enough to pass on search ranking. */
export function Tile({
  url,
  title,
  note,
  strong = false,
  widgetId,
  target,
  kind = "link",
}: {
  url: string;
  title: string;
  note: string;
  strong?: boolean;
  widgetId: string;
  target?: string;
  kind?: "link" | "mail" | "phone";
}) {
  const platform = kind === "link" ? platformOf(url) : null;
  const name = title || (platform ? note : displayHost(url)) || url;
  return (
    <a
      className={`tl ${platform ? "acc" : "own"}${strong ? " key" : ""}`}
      href={url}
      rel="nofollow ugc noopener"
      data-ev="widget_click"
      data-w={widgetId}
      data-t={target}
    >
      <PlatformIcon platform={platform ?? (kind === "mail" ? "mail" : "web")} />
      <span className="tl-x">
        <b>{name}</b>
        {note && note !== name ? <small>{note}</small> : null}
      </span>
      <GoArrow />
    </a>
  );
}

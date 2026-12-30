"use client";

import { useState } from "react";
import type { VideoEmbed } from "../video";

/**
 * A still picture until someone presses play. The player, its scripts and its
 * cookies only load then.
 */
export function VideoPlayer({ embed, title, widgetId }: { embed: VideoEmbed; title: string; widgetId: string }) {
  const [playing, setPlaying] = useState(false);
  const name = title || `${embed.provider} video`;
  return (
    <div className={`vid${embed.portrait ? " vid-tall" : ""}`}>
      {playing ? (
        <iframe
          src={embed.src}
          title={name}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
        />
      ) : (
        <button type="button" onClick={() => setPlaying(true)} aria-label={`Play ${name}`} data-ev="widget_click" data-w={widgetId}>
          {embed.poster ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={embed.poster} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />
          ) : null}
          <span className="vid-play" aria-hidden>
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5.2v13.6a.7.7 0 0 0 1.07.6l10.7-6.8a.7.7 0 0 0 0-1.2L9.07 4.6A.7.7 0 0 0 8 5.2Z" />
            </svg>
          </span>
          <span className="vid-x">
            <b>{name}</b>
            <small>{embed.provider}</small>
          </span>
        </button>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";

/** Steps aside when Meta's address has expired, so the drawn cover shows. */
export function CoverImage({ url, eager }: { url: string; eager: boolean }) {
  const [broken, setBroken] = useState<string | null>(null);
  if (broken === url) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt=""
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      referrerPolicy="no-referrer"
      // The picture may have failed before React was listening.
      ref={(image) => {
        if (image?.complete && image.naturalWidth === 0) setBroken(url);
      }}
      onError={() => setBroken(url)}
    />
  );
}

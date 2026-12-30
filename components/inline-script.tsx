"use client";

/**
 * A script that runs while the page is still being read, before the first
 * paint. The type changes in the browser because React warns about scripts
 * it can't run (node_modules/next/dist/docs, "Preventing Flash").
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

import { ImageResponse } from "next/og";

export const cardSize = { width: 1200, height: 630 };

/** The picture shown when someone shares a link. Words only, so it needs no outside files. */
export function socialCard({ title, line, address }: { title: string; line: string; address: string }) {
  const cut = (text: string, most: number) => (text.length > most ? `${text.slice(0, most - 1).trimEnd()}…` : text);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#111111",
          color: "#ffffff",
          padding: "72px 80px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: title.length > 26 ? 88 : 120, lineHeight: 1.02, letterSpacing: "-0.045em" }}>{cut(title, 60)}</div>
          <div style={{ display: "flex", marginTop: 32, fontSize: 40, lineHeight: 1.3, color: "#c9c9c9" }}>{cut(line, 130)}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", fontSize: 34 }}>
          <svg width="52" height="52" viewBox="0 0 100 100" fill="none" style={{ marginRight: 20 }}>
            <circle cx="50" cy="50" r="38.5" stroke="#ffffff" strokeWidth="23" />
            <circle cx="50" cy="64.5" r="12.5" fill="#ff4d12" />
          </svg>
          {address}
        </div>
      </div>
    ),
    // Short enough that a changed name or a page taken down shows soon.
    { ...cardSize, headers: { "Cache-Control": "public, max-age=60, s-maxage=60" } },
  );
}

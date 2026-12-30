"use client";

/** The last resort: the layout itself failed, so nothing else is loaded. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ font: "17px/1.5 system-ui, sans-serif", margin: 0, padding: "18vh 24px", color: "#111", background: "#f2f2f2" }}>
        <title>Something broke</title>
        <h1 style={{ fontSize: 48, fontWeight: 500, letterSpacing: "-0.04em", margin: "0 0 12px" }}>Something broke</h1>
        <p style={{ margin: "0 0 24px" }}>It’s on our side, not yours. Nothing you saved is lost.</p>
        <button type="button" onClick={() => retry()} style={{ font: "inherit", padding: "12px 20px", border: 0, borderRadius: 12, background: "#111", color: "#fff" }}>
          Try again
        </button>
      </body>
    </html>
  );
}

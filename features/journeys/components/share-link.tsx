"use client";

import { useEffect, useState } from "react";

export function ShareLink({ url, className }: { url: string; className?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2500);
    return () => clearTimeout(timer);
  }, [state]);
  return (
    <button
      type="button"
      className={className}
      onClick={() => navigator.clipboard.writeText(url).then(() => setState("copied"), () => setState("failed"))}
    >
      <span aria-live="polite">{{ idle: "Copy link", copied: "Link copied", failed: "Copy it from the address bar" }[state]}</span>
    </button>
  );
}

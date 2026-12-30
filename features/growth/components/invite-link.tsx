"use client";

import Link, { useLinkStatus } from "next/link";
import { useEffect, useEffectEvent, useState, type ComponentProps, type ReactNode } from "react";
import type { Via } from "../link";

type Props = Omit<ComponentProps<typeof Link>, "prefetch"> & {
  /** Set only on an invitation to a visitor: what to count when it's tapped. */
  counts?: { via: Via; journeyId?: string } | false;
};

/** A link out of a public page. It isn't fetched ahead, so it costs visitors nothing. */
export function OnwardLink({ counts, children, ...props }: Props) {
  const marks = counts ? { "data-ev": "invite_tapped", "data-v": counts.via, "data-j": counts.journeyId } : {};
  return (
    <Link {...props} {...marks} prefetch={false}>
      {children}
    </Link>
  );
}

/** True once the next page has taken long enough to need saying so. */
export function useSlow() {
  const [slow, setSlow] = useState(false);
  return [slow, <Waiting key="waiting" onSlow={setSlow} />] as const;
}

function Waiting({ onSlow }: { onSlow: (slow: boolean) => void }) {
  const { pending } = useLinkStatus();
  const tell = useEffectEvent(onSlow);
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => tell(true), 300);
    // The back button can bring this page back exactly as it was left.
    const back = (event: PageTransitionEvent) => event.persisted && tell(false);
    window.addEventListener("pageshow", back);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pageshow", back);
      tell(false);
    };
  }, [pending]);
  return null;
}

/** What's inside the button. Both states share one spot, so its width never changes. */
export function ButtonLabel({ slow, children }: { slow: boolean; children: ReactNode }) {
  return (
    <>
      <span className="gb-a">{children}</span>
      <span className="gb-b" role="status">
        <svg viewBox="0 0 24 24" aria-hidden>
          <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="3" />
          <circle className="gb-d" cx="12" cy="16" r="2.6" />
        </svg>
        {slow ? "Opening" : null}
      </span>
    </>
  );
}

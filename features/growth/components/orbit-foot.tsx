"use client";

import { useRef } from "react";
import type { Source } from "../link";
import { footFor } from "../viewer";
import { ButtonLabel, OnwardLink, useSlow } from "./invite-link";
import { PoweredBy, ReportLink } from "./powered-by";
import { useInvitation, useVisit } from "./visiting";
import "./growth.css";

/** Orbit's own line under a creator's page, after everything they added. It wears their look. */
export function OrbitFoot({ username }: { username: string }) {
  const box = useRef<HTMLElement>(null);
  const { viewer } = useVisit();
  const source: Source = { from: username, via: "page" };
  useInvitation(box, source);
  const [slow, waiting] = useSlow();
  const { line, address, end, action, href, invites } = footFor(viewer, username);
  return (
    <footer ref={box} className="of">
      <div className="of-in">
        <div className="of-by">
          <PoweredBy />
          <ReportLink path={`/${username}`} />
        </div>
        <p className={address ? "of-l of-me" : "of-l"}>
          {line}
          {address ? <span>{address}</span> : null}
          {end}
        </p>
        <OnwardLink href={href} className="gb" aria-busy={slow} counts={invites && { via: "page" }}>
          <ButtonLabel slow={slow}>{action}</ButtonLabel>
          {waiting}
        </OnwardLink>
      </div>
    </footer>
  );
}

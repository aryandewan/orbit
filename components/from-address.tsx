"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useEffectEvent } from "react";

type Props = { name: string; onValue: (value: string) => void };

/**
 * Hands over a value from the address bar (`?name=…`). Only this waits for the
 * address, so the form around it is there from the first moment and never gets
 * swapped for another copy while someone is typing in it.
 */
export function FromAddress(props: Props) {
  return (
    <Suspense fallback={null}>
      <Reader {...props} />
    </Suspense>
  );
}

function Reader({ name, onValue }: Props) {
  const value = useSearchParams().get(name);
  const report = useEffectEvent(onValue);
  useEffect(() => {
    if (value) report(value);
  }, [value]);
  return null;
}

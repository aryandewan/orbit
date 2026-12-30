"use client";

import { useSyncExternalStore } from "react";
import { shortDate } from "@/lib/dates";

const subscribe = (tick: () => void) => {
  const timer = setInterval(tick, 30_000);
  return () => clearInterval(timer);
};
/** Rounded, so React sees the same value between ticks. */
const now = () => Math.floor(Date.now() / 30_000) * 30_000;

export function describeAgo(iso: string, time: number): string {
  const minutes = Math.round((time - Date.parse(iso)) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} ${minutes === 1 ? "minute" : "minutes"} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  return `on ${shortDate(iso)}`;
}

export function TimeAgo({ iso }: { iso: string }) {
  const time = useSyncExternalStore(subscribe, now, () => null);
  return <time dateTime={iso}>{time === null ? `on ${shortDate(iso)}` : describeAgo(iso, time)}</time>;
}

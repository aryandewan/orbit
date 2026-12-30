/** Dates read the same on the server and in every browser: always UTC. */
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const long = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** "29 Dec 2026" */
export const shortDate = (iso: string) => day.format(new Date(iso));
/** "29 December 2026" */
export const longDate = (iso: string) => long.format(new Date(iso));
/** "2026-12-29" */
export const isoDay = (time: number | Date) => new Date(time).toISOString().slice(0, 10);
const short = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
/** "29 Dec" */
export const dayMonth = (iso: string) => short.format(new Date(iso));

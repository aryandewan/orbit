import "server-only";

type Fields = Record<string, string | number | boolean | null | undefined>;

/**
 * One JSON line per event. Callers pass ids and codes only: never tokens,
 * captions, email addresses or raw responses from Meta.
 */
export function log(level: "info" | "warn" | "error", event: string, fields: Fields = {}) {
  const line = JSON.stringify({ level, event, ...fields });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.info(line);
}

/** The safe part of an unknown error. */
export function errorName(error: unknown): string {
  if (error && typeof error === "object") {
    const { code, name } = error as { code?: unknown; name?: unknown };
    if (typeof code === "string" && code) return code;
    if (typeof name === "string") return name;
  }
  return "unknown";
}

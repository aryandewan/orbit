/**
 * Where to send someone after signing in. Only paths inside the app are
 * accepted, so a crafted link can't bounce people to another site.
 */
const ALLOWED = [/^\/dashboard(?:[/?#]|$)/, /^\/onboarding(?:[/?#]|$)/, /^\/reset-password(?:[?#]|$)/];

export function safeNextPath(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string" || value.length > 300) return fallback;
  // Browsers read "\" as "/", and drop tabs and new lines inside URLs.
  if (/[\\\u0000-\u001f\u007f]/.test(value) || !value.startsWith("/") || value.startsWith("//")) {
    return fallback;
  }
  let url: URL;
  try {
    url = new URL(value, "http://orbit.invalid");
  } catch {
    return fallback;
  }
  if (url.origin !== "http://orbit.invalid") return fallback;
  const path = `${url.pathname}${url.search}${url.hash}`;
  return ALLOWED.some((pattern) => pattern.test(path)) ? path : fallback;
}

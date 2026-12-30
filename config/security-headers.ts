/**
 * Sent with every response. The policy is fixed rather than built per request:
 * a nonce would make every page dynamic, including the ones visitors see. The
 * cost is that inline scripts are allowed, so Orbit never renders HTML that
 * someone typed. See docs/security.md.
 */
export function securityHeaders(options: { appUrl?: string; supabaseUrl?: string; dev: boolean }) {
  const https = !options.dev && options.appUrl?.startsWith("https:");
  const storage = options.supabaseUrl ? new URL(options.supabaseUrl).origin : "";
  const policy: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", ...(options.dev ? ["'unsafe-eval'"] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    // Reel covers come from Meta's image hosts, video posters from YouTube's.
    "img-src": ["'self'", "data:", "blob:", storage, "https://*.cdninstagram.com", "https://*.fbcdn.net", "https://i.ytimg.com"],
    "font-src": ["'self'"],
    "connect-src": ["'self'", ...(options.dev ? ["ws:"] : [])],
    // The three players in features/widgets/video.ts.
    "frame-src": ["https://www.youtube-nocookie.com", "https://player.vimeo.com", "https://www.instagram.com"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  const csp = Object.entries(policy)
    .map(([name, values]) => `${name} ${values.filter(Boolean).join(" ")}`)
    .concat(https ? ["upgrade-insecure-requests"] : [])
    .join("; ");
  return [
    { key: "Content-Security-Policy", value: csp },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
    ...(!https ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
  ];
}

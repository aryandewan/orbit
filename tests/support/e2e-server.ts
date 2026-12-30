/** Builds Orbit, then serves it together with the pretend Meta. Used by Playwright. */
import { spawn, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const port = process.env.E2E_PORT ?? "3100";
const metaPort = String(Number(port) + 1);

// Its own ports, so it can run next to `npm run dev:fake-meta`. These replace
// whatever .env.local says, so the tests never talk to the real Meta.
Object.assign(process.env, parseEnv(readFileSync(here("./fake-meta.env"), "utf8")), {
  FAKE_META_PORT: metaPort,
  META_FAKE_ORIGIN: `http://localhost:${metaPort}`,
  META_REDIRECT_URI: `http://localhost:${port}/api/integrations/instagram/callback`,
  NEXT_PUBLIC_APP_URL: `http://localhost:${port}`,
  // The button has to be there to test what it sends. Nothing reaches Google.
  AUTH_GOOGLE_ENABLED: "true",
});

const next = here("../../node_modules/next/dist/bin/next");
const build = spawnSync(process.execPath, [next, "build"], { stdio: "inherit" });
if (build.status !== 0) process.exit(build.status ?? 1);

await import(new URL("./fake-meta-server.ts", import.meta.url).href);
const server = spawn(process.execPath, [next, "start", "-p", port], { stdio: "inherit" });
server.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => server.kill(signal));

/** `npm run dev:fake-meta`: the dev server and the pretend Meta, together. */
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
process.loadEnvFile(here("./fake-meta.env"));
await import(new URL("./fake-meta-server.ts", import.meta.url).href);

const next = spawn(process.execPath, [here("../../node_modules/next/dist/bin/next"), "dev", ...process.argv.slice(2)], { stdio: "inherit" });
next.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => next.kill(signal));

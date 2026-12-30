import { defineConfig } from "@playwright/test";

// The four journeys from the brief, against a production build, the local
// Supabase stack and a pretend Meta. See docs/testing.md.
process.loadEnvFile(".env.local");
const port = 3100;

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/support/require-supabase.ts",
  fullyParallel: false,
  workers: 2,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: "list",
  use: {
    baseURL: `http://localhost:${port}`,
    // Uses the Chrome that's already installed instead of downloading a browser.
    channel: "chrome",
    actionTimeout: 10_000,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node tests/support/e2e-server.ts",
    url: `http://localhost:${port}/robots.txt`,
    timeout: 180_000,
    reuseExistingServer: true,
    env: { E2E_PORT: String(port) },
  },
});

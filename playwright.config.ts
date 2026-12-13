import { defineConfig, devices } from "@playwright/test";

/**
 * Browser tests against the production build, with rule-based answers (no AI calls).
 * Run `npm run build` and `npm run db:seed` first, then `npm run test:e2e`.
 * On Windows they use the installed Edge, so there is no browser to download.
 */
const PORT = 3100;
const DEMO_PORT = 3101;
const origin = `http://localhost:${PORT}`;

function server(port: number, env: Record<string, string> = {}) {
  const url = `http://localhost:${port}`;
  return {
    command: `npx next start -p ${port}`,
    url: `${url}/login`,
    timeout: 120_000,
    env: { APP_URL: url, BETTER_AUTH_URL: url, AI_PROVIDER: "none", DEMO_MODE: "false", ...env },
  };
}

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    ...devices["Desktop Chrome"],
    channel: process.platform === "win32" ? "msedge" : undefined,
    baseURL: origin,
    trace: "retain-on-failure",
  },
  webServer: [
    server(PORT),
    // The same build as a public demo: read-only, open to everybody.
    server(DEMO_PORT, { DEMO_MODE: "true" }),
  ],
});

import { defineConfig, devices } from "@playwright/test";

/**
 * Browser tests against the production build, with rule-based answers (no AI calls).
 * Run `npm run build` and `npm run db:seed` first, then `npm run test:e2e`.
 * On Windows they use the installed Edge, so there is no browser to download.
 */
const PORT = 3100;
const origin = `http://localhost:${PORT}`;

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
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `${origin}/login`,
    timeout: 120_000,
    env: { APP_URL: origin, BETTER_AUTH_URL: origin, AI_PROVIDER: "none" },
  },
});

import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests in a real browser.
 * Uses the locally installed Google Chrome (`channel: "chrome"`) — no browser download needed.
 * Runs against a production build: `npm run test:e2e` builds first, then starts `next start`.
 */
const PORT = 3200;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: "chrome",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: "chrome" } },
    { name: "mobile", use: { ...devices["Pixel 7"], channel: "chrome" } },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: false,
    // Production build on this machine: keep photos in the local .data/ folder instead of Supabase
    env: { STORAGE_DRIVER: "local" },
    timeout: 60_000,
  },
});

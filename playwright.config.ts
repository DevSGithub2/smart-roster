// [CONFIG]
// What: Settings for the browser tests: Chromium, one test at a time, reset before and after.
// Why:  The tests use the real shared database, so they must not run in parallel.

import { defineConfig, devices } from "@playwright/test";

// Browser tests (e2e/) click through the real app in Chromium. By default they build the app and
// start it on PORT; set E2E_BASE_URL to test a deployment instead, such as the live demo. Either
// way the app uses a real Supabase database, so the tests change its data while they run. The
// setup and teardown projects press "Reset demo data" before and after.
const PORT = 3100;
const deployment = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "./e2e",
  // One shared database: tests run one at a time, and a failure is never retried on data the
  // failed attempt already changed.
  workers: 1,
  retries: 0,
  timeout: 60_000,
  // Server actions (generate, re-check) take a few seconds against the real database.
  expect: { timeout: 15_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: deployment ?? `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "reset demo data", testMatch: /demo-data\.setup\.ts/, teardown: "restore demo data" },
    { name: "restore demo data", testMatch: /demo-data\.teardown\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
      dependencies: ["reset demo data"],
    },
  ],
  webServer: deployment
    ? undefined
    : {
        command: `npm run build && npm run start -- --port ${PORT}`,
        url: `http://localhost:${PORT}`,
        reuseExistingServer: !process.env.CI,
        timeout: 240_000,
      },
});

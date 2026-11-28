import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  // `github` turns each failure into a check-run annotation, so a red run is readable
  // from the API/PR without downloading the full log.
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {
    baseURL: "http://127.0.0.1:3099",
    trace: "on-first-retry",
  },
  expect: { timeout: 10_000 },
  timeout: 45_000,
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "npm run start -- -p 3099",
    url: "http://127.0.0.1:3099",
    reuseExistingServer: !process.env.CI,
    timeout: 60000,
  },
});

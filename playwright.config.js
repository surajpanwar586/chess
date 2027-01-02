import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",

  fullyParallel: false,

  workers: 2,
  globalSetup: "./scripts/playwright-server.mjs",

  timeout: 60000,

  expect: {
    timeout: 15000,
  },

  retries: 0,

  reporter: [
    ["list"],
    ["html", { open: "never" }],
  ],

  use: {
    baseURL: "http://127.0.0.1:5297",
    browserName: "chromium",
    headless: true,
    viewport: {
      width: 1440,
      height: 900,
    },
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    trace: "retain-on-failure",
  },
});
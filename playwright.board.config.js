import { defineConfig } from "@playwright/test";

// Board and profile UI checks use a guest session without any production keys.
const host = "127.0.0.1";
const reuseGuestServer = process.env.CHESS_REUSE_GUEST_SERVER === "1";
const baseURL = "http://" + host + (reuseGuestServer ? ":5173" : ":5298");
export default defineConfig({
  testDir: "./tests",
  testMatch: /\/(gameplay|undo|computer|game-resume|profile-page|phone|language)\.spec\.js$/,
  outputDir: "./test-results-board",
  timeout: 60000,
  workers: 2,
  expect: { timeout: 15000 },
  reporter: "list",
  use: {
    baseURL,
    viewport: { width: 1440, height: 900 },
    launchOptions: { args: ["--disable-background-networking"] },
    proxy: { server: "http://127.0.0.1:1", bypass: host },
  },
  webServer: reuseGuestServer ? undefined : {
    command: "node node_modules/vite/bin/vite.js --host " + host + " --port 5298 --strictPort",
    url: baseURL,
    env: {
      VITE_SUPABASE_URL: "http://127.0.0.1:59998",
      VITE_SUPABASE_PUBLISHABLE_KEY: "local-only",
    },
  },
});

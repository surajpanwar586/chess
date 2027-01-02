import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";

process.env.VITE_SUPABASE_URL = "http://127.0.0.1:59998";
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = "local-only";
const server = await createServer({ cacheDir: "node_modules/.vite-clock",
  server: { host: "127.0.0.1", port: 5295, strictPort: true } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ args: ["--disable-background-networking"] });
  const page = await browser.newPage({ viewport: { width: 320, height: 640 }, hasTouch: true });
  const base = "http://127.0.0.1:5295";
  await page.route("**/*", r => r.request().url().startsWith(base + "/") ? r.continue() : r.abort());
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(base + "/play");
  await page.getByRole("link", { name: /Chess Clock/ }).tap();
  const button = name => page.getByRole("button", { name, exact: true });
  const white = button("White clock");
  const black = button("Black clock");
  await expect(white).toContainText("5:00");
  const start = Date.UTC(2027, 0, 2);
  const at = seconds => page.clock.setFixedTime(new Date(start + seconds * 1000));
  await at(0);
  await page.getByRole("combobox").selectOption("3+2");
  await button("Start").tap();
  await expect(black).toBeDisabled();
  await at(5);
  await white.tap();
  await expect(white).toContainText("2:57");
  await expect(white).toBeDisabled();
  await at(12);
  await black.tap();
  await expect(black).toContainText("2:55");
  await at(15);
  await button("Pause").tap();
  await at(100);
  await expect(white).toContainText("2:54");
  await button("Resume").tap();
  await at(275);
  await white.evaluate(el => el.click());
  await expect(white).toContainText("Time up");
  await expect(black).toBeDisabled();
  await button("Reset").tap();
  await expect(black).toContainText("3:00");
  await expect(white).toContainText("3:00");
  for (const [width, height] of [[320,640],[640,320],[1440,900]]) {
    await page.setViewportSize({width, height});
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
      document.documentElement.scrollHeight <= innerHeight)).toBe(true);
  }
  await page.getByRole("link", { name: "Back to Play" }).click();
  await expect(page.getByRole("link", { name: /Chess Clock/ })).toBeVisible();
  expect(errors).toEqual([]);
  console.log("Clock switching, increments, pause, flag, reset, layout and navigation passed");
} finally {
  await browser?.close();
  await server.close();
}

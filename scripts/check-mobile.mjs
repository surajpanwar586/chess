import { chromium, webkit, expect } from "@playwright/test";
import { preview } from "vite";
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

const targets = [
  [chromium, 360, "mobile/android/app/src/main/assets/public"],
  [webkit, 390, "mobile/ios/App/App/public"],
];
for (const entry of await readdir("mobile/www", { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const source = join(entry.parentPath, entry.name);
  const bytes = await readFile(source);
  for (const [, , dir] of targets) {
    const copy = await readFile(join(dir, relative("mobile/www", source)));
    expect(copy.equals(bytes), source).toBe(true);
  }
}
console.log("Both native asset copies match the mobile build");
for (const [engine, width, outDir] of targets) {
  if (process.argv.includes("--assets-only")) continue;
  const server = await preview({
    configFile: false,
    build: { outDir },
    preview: { host: "127.0.0.1", port: 5294, strictPort: true },
  });
  let browser;
  try {
    browser = await engine.launch({
      executablePath: engine === webkit ? process.env.WEBKIT_PATH : undefined,
    });
    const page = await browser.newPage({
      viewport: { width, height: 800 }, isMobile: true, hasTouch: true,
    });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    const base = "http://127.0.0.1:5294/";
    await page.route("**/*", r => r.request().url().startsWith(base) ? r.continue() : r.abort());
    await page.goto(base);
    await expect(page.locator(".bot-card")).toHaveCount(8);
    const checkWidth = async () =>
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await checkWidth();
    await page.locator(".bot-card").first().tap();
    await page.getByRole("button", { name: /Play White/ }).tap();
    await page.getByRole("button", { name: "Start Game", exact: true }).tap();
    for (const square of ["e2", "e4"]) await page.locator('[data-square="' + square + '"]').tap();
    await expect(page.locator(".game-status")).toContainText("White to move", { timeout: 40000 });
    await expect(page.getByRole("button", { name: /Undo/ })).toBeEnabled();
    await checkWidth();
    await page.getByRole("link", { name: "Clock", exact: true }).tap();
    await page.getByRole("button", { name: "Start", exact: true }).tap();
    await page.getByRole("button", { name: "White clock" }).tap();
    await expect(page.getByRole("button", { name: "Black clock" })).toBeEnabled();
    await page.getByRole("button", { name: "Pause" }).tap();
    await page.getByRole("button", { name: "Reset" }).tap();
    await checkWidth();
    expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
    expect(errors).toEqual([]);
    console.log(engine.name(), width, "mobile game passed");
  } finally {
    await browser?.close();
    await server.close();
  }
}

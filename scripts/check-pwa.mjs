import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { build, preview } from "vite";
import { metadata, pages } from "../src/utils/metadata.js";

// Run against an isolated production build, without contacting the live project.
process.env.VITE_SUPABASE_URL = "http://127.0.0.1:59998";
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = "test-only";
const outDir = await mkdtemp(join(tmpdir(), "chess-pwa-"));
let server, browser;
try {
  await build({ build: { outDir, emptyOutDir: false }, logLevel: "warn" });
  server = await preview({ build: { outDir }, preview: { host: "127.0.0.1", port: 0 } });
  const origin = "http://127.0.0.1:" + server.httpServer.address().port;
  // Check the served HTML without relying on React or the service worker.
  const titles = new Set();
  for (const path of Object.keys(pages)) {
    const response = await fetch(origin + path);
    assert.equal(response.status, 200, path);
    const html = await response.text();
    const { title, description } = metadata(path);
    assert.ok(html.includes("<title>" + title + "</title>"), path);
    assert.ok(html.includes('name="description" content="' + description + '"'), path);
    titles.add(title);
  }
  assert.equal(titles.size, Object.keys(pages).length);
  console.log(titles.size, "public routes served distinct titles and matching descriptions");
  browser = await chromium.launch();
  const context = await browser.newContext({ isMobile: true, hasTouch: true, viewport: { width: 360, height: 800 } });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  await page.goto(origin);
  await page.locator(".home-play-grid").waitFor();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const client = await context.newCDPSession(page);
  const { manifest } = await client.send("Page.getAppManifest");
  assert.match(manifest.display, /^(kStandalone|standalone)$/);
  const { installabilityErrors } = await client.send("Page.getInstallabilityErrors");
  assert.deepEqual(installabilityErrors, []);
  const dimensions = await page.evaluate(async () => {
    const manifest = await (await fetch(document.querySelector('link[rel=manifest]').href)).json();
    const icons = [...manifest.icons, { src: document.querySelector('link[rel=apple-touch-icon]').href }];
    return Promise.all(icons.map(async icon => {
      const image = new Image();
      image.src = icon.src;
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    }));
  });
  assert.deepEqual(dimensions, [[192,192],[512,512],[512,512],[180,180]]);
  console.log("Chromium installability, manifest and icon checks passed");

  // Simulate the one-use browser prompt. Never install on the user's device.
  await page.evaluate(() => {
    const event = new Event("beforeinstallprompt", { cancelable: true });
    event.prompt = async () => { window.promptCount = (window.promptCount || 0) + 1; };
    window.dispatchEvent(event);
  });
  const install = page.getByRole("button", { name: "Install Chess" });
  await install.tap();
  await install.waitFor({ state: "hidden" });
  assert.equal(await page.evaluate(() => window.promptCount), 1);
  await page.goto(origin + "/profile");
  await page.locator(".profile-page").waitFor();
  const cached = await page.evaluate(async () => {
    const urls = [];
    for (const key of await caches.keys()) {
      for (const request of await (await caches.open(key)).keys()) urls.push(request.url);
    }
    return urls;
  });
  assert.deepEqual(cached, [origin + "/offline.html"]);
  await context.setOffline(true);
  await page.goto(origin + "/play");
  await page.getByText("You’re offline").waitFor();
  await context.setOffline(false);
  await page.getByText("Try again").tap();
  await page.locator('[data-square="e2"]').waitFor();
  console.log("Install prompt, cache contents, offline fallback and reconnect passed");
} finally {
  await browser?.close();
  await server?.close();
  await rm(outDir, { recursive: true, force: true });
}

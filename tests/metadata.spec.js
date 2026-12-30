import { test, expect } from "@playwright/test";

test("Home skips board assets and uses client navigation with localized metadata", async ({ page }) => {
  const resources = [];
  page.on("request", request => resources.push(new URL(request.url()).pathname));
  await page.goto("/");
  await expect(page.locator(".home-play-card.online")).toBeVisible();
  await expect(page).toHaveTitle(/Play Chess Online/);
  expect(resources.filter(path => /ChessBoard\.jsx|OnlinePage\.jsx|\/sounds\/|\/engine\//.test(path))).toEqual([]);
  const start = await page.evaluate(() => performance.timeOrigin);
  await page.locator(".home-feature-card[href='/puzzles']").click();
  await expect(page).toHaveTitle(/Chess Puzzles/);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /Train tactics/);
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(start);
  await page.locator(".language-button").click();
  await expect(page).toHaveTitle(/पहेलियाँ/);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /विषय/);
  await page.goBack();
  await expect(page).toHaveTitle(/ऑनलाइन शतरंज/);
});

test("Personal pages avoid indexing and do not leak IDs into metadata", async ({ page }) => {
  await page.goto("/profile/history/example-game-id");
  const robots = page.locator('meta[name="robots"]');
  await expect(robots).toHaveAttribute("content", "noindex,follow");
  await expect(page).toHaveTitle("Game History | Chess Master");
  await expect(page.locator('meta[name="description"]')).not.toHaveAttribute("content", /example-game-id/);
  await page.locator(".menu-link[href='/learn']").click();
  await expect(robots).toHaveAttribute("content", "index,follow");
  await expect(page).toHaveTitle("Learn Chess | Chess Master");
});

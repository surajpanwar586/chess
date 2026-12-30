import { test, expect } from "@playwright/test";

test.use({ isMobile: true, hasTouch: true, viewport: { width: 320, height: 568 } });

test("Small phone can finish, review and restart a local game", async ({ page }) => {
  await page.goto("/play");
  const square = id => page.locator('[data-square="' + id + '"]');
  const nav = page.locator(".mobile-nav");
  await expect(square("h1")).toBeVisible();
  await expect(page.locator("h1")).toHaveCSS("color", "rgb(245, 247, 255)");
  const bottom = (await nav.boundingBox()).y;
  for (const control of await page.locator(".mobile-link, .game-controls button, .play-modes a").all()) {
    expect((await control.boundingBox()).height).toBeGreaterThanOrEqual(44);
  }
  for (const [from, to, next] of [
    ["f2", "f3", "Black"], ["e7", "e5", "White"],
    ["g2", "g4", "Black"], ["d8", "h4", null],
  ]) {
    const box = await square("h1").boundingBox();
    expect(box.y + box.height).toBeLessThanOrEqual(bottom);
    expect(box.width).toBeGreaterThanOrEqual(37);
    await square(from).tap();
    await square(to).tap();
    if (next) await expect(page.locator(".game-status")).toContainText(next + " to move");
  }
  await expect(page.getByRole("dialog")).toContainText("Black Wins!");
  await expect(page.getByRole("dialog")).toContainText("By checkmate");
  await page.getByText("Review Game", { exact: true }).tap();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Restart", exact: true }).tap();
  await expect(page.locator(".game-status")).toContainText("White to move");
});

test("Starting a computer game brings the board into view", async ({ page }) => {
  await page.goto("/play/computer");
  await page.getByRole("button", { name: "Start Game", exact: true }).tap();
  await expect(page.locator('[data-square="a8"]')).toBeInViewport({ ratio: 1 });
  const square = await page.locator('[data-square="h1"]').boundingBox();
  expect(square.y + square.height).toBeLessThanOrEqual((await page.locator(".mobile-nav").boundingBox()).y);
});

test("Guest pages fit a narrow phone and landscape without horizontal scrolling", async ({ page }) => {
  test.setTimeout(120000);
  for (const path of [
    "/", "/play", "/play/computer", "/play/online", "/play/960", "/play/daily",
    "/analysis", "/learn", "/puzzles", "/watch", "/profile", "/profile/history",
    "/community", "/community/arena", "/community/swiss", "/admin",
    "/privacy", "/contact", "/terms", "/fair-play", "/delete-account",
  ]) {
    await page.goto(path);
    await expect(page.locator("main > p").filter({ hasText: /^(Loading|Checking access)/ })).toHaveCount(0);
    for (const size of [{ width: 320, height: 568 }, { width: 740, height: 360 }]) {
      await page.setViewportSize(size);
      await expect(page.locator(".mobile-nav")).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth),
        { message: path + " at " + size.width, timeout: 3000 }).toBeLessThanOrEqual(size.width);
    }
  }
});

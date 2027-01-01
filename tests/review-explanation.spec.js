import { test, expect } from "@playwright/test";

test("Stockfish review explains the move allowing Fool's Mate", async ({ page }) => {
  await page.goto("/play");
  for (const square of ["f2", "f3", "e7", "e5", "g2", "g4", "d8", "h4"]) {
    await page.locator('[data-square="' + square + '"]').click();
  }
  await page.getByRole("button", { name: "Review Game", exact: true }).click();
  const review = page.getByRole("region", { name: "Game review" });
  await review.getByRole("button", { name: "Review game", exact: true }).click();
  await expect(review.locator(".review-grades button")).toHaveCount(4, { timeout: 45000 });
  await expect(review.locator(".move-explanation")).toContainText("Black can checkmate immediately with Qh4#");
  await review.locator(".review-grades button").last().click();
  await expect(review.locator(".move-explanation")).toHaveCount(0);
});

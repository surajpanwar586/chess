import { test, expect } from "@playwright/test";

async function move(page, from, to) {
  const source = page.locator(`[data-square="${from}"]`);
  const destination = page.locator(`[data-square="${to}"]`);

  const piece = await source.locator("img").getAttribute("src");

  await source.click();
  await destination.click();

  await expect(destination.locator("img")).toHaveAttribute(
    "src",
    piece
  );

  await expect(source.locator("img")).toHaveCount(0);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/play");
});

test("Undo is disabled before the first move", async ({ page }) => {
  await expect(
    page.getByRole("button", { name: /Undo/ })
  ).toBeDisabled();
});

test("Undo reverses a legal move", async ({ page }) => {
  await move(page, "e2", "e4");

  await page.getByRole("button", { name: /Undo/ }).click();

  await expect(
    page.getByText("White to move", { exact: true })
  ).toBeVisible();

  await expect(
    page.getByRole("button", { name: /Undo/ })
  ).toBeDisabled();

  // Confirm the pawn has returned to e2.
  await move(page, "e2", "e4");

  await expect(
    page.getByText("Black to move", { exact: true })
  ).toBeVisible();
});

test("Undo reverses Black's move", async ({ page }) => {
  await move(page, "e2", "e4");
  await move(page, "e7", "e5");

  await page.getByRole("button", { name: /Undo/ }).click();

  await expect(
    page.getByText("Black to move", { exact: true })
  ).toBeVisible();

  await move(page, "e7", "e5");

  await expect(
    page.getByText("White to move", { exact: true })
  ).toBeVisible();
});

test("Undo restores a captured piece", async ({ page }) => {
  await move(page, "e2", "e4");
  await move(page, "d7", "d5");
  await move(page, "e4", "d5");

  await expect(
    page.locator('.captured-piece-image[src$="/bP.svg"]')
  ).toHaveCount(1);

  await page.getByRole("button", { name: /Undo/ }).click();

  await expect(
    page.locator(".captured-piece-image")
  ).toHaveCount(0);

  // Confirm the restored pawn can be captured again.
  await move(page, "e4", "d5");

  await expect(
    page.locator('.captured-piece-image[src$="/bP.svg"]')
  ).toHaveCount(1);
});

test("Multiple Undo actions restore the starting position", async ({ page }) => {
  await move(page, "e2", "e4");
  await move(page, "e7", "e5");
  await move(page, "g1", "f3");

  const undo = page.getByRole("button", { name: /Undo/ });

  await undo.click();
  await undo.click();
  await undo.click();

  await expect(undo).toBeDisabled();

  await expect(
    page.getByText("White to move", { exact: true })
  ).toBeVisible();
});

test("Undo is disabled during history review", async ({ page }) => {
  await move(page, "e2", "e4");
  await move(page, "e7", "e5");

  await page.keyboard.press("ArrowLeft");

  await expect(
    page.getByText(/Reviewing game/)
  ).toBeVisible();

  await expect(
    page.getByRole("button", { name: /Undo/ })
  ).toBeDisabled();

  await page.keyboard.press("ArrowRight");

  await expect(
    page.getByRole("button", { name: /Undo/ })
  ).toBeEnabled();
});
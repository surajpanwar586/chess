import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function clickSquares(page, from, to) {
  await page.locator(`[data-square="${from}"]`).click();
  await page.locator(`[data-square="${to}"]`).click();
}

// Check the board after each legal move before starting the next one.
async function move(page, from, to) {
  const source = page.locator(`[data-square="${from}"] img`);
  const destination = page.locator(`[data-square="${to}"] img`);
  await expect(source).toBeVisible();
  const piece = await source.getAttribute("src");
  expect(piece).toBeTruthy();

  await clickSquares(page, from, to);

  await expect(destination, `Expected ${from} to ${to} to finish`).toHaveAttribute("src", piece);
  await expect(source).toHaveCount(0);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/play");
});

test("White makes a legal move", async ({ page }) => {
  await move(page, "e2", "e4");

  await expect(
    page.getByText("Black to move", { exact: true })
  ).toBeVisible();
});

test("Both players can make legal moves", async ({ page }) => {
  await move(page, "e2", "e4");
  await move(page, "e7", "e5");

  await expect(
    page.getByText("White to move", { exact: true })
  ).toBeVisible();
});

test("Illegal pawn move is rejected", async ({ page }) => {
  await clickSquares(page, "e2", "e5");

  await expect(
    page.getByText("White to move", { exact: true })
  ).toBeVisible();

  await expect(
    page.getByRole("button", { name: /Undo/ })
  ).toBeDisabled();
});

test("White captures a black pawn", async ({ page }) => {
  await move(page, "e2", "e4");
  await move(page, "d7", "d5");
  await move(page, "e4", "d5");

  await expect(
    page.locator('.captured-piece-image[src$="/bP.svg"]')
  ).toBeVisible();
});

test("Black captures a white pawn", async ({ page }) => {
  await move(page, "e2", "e4");
  await move(page, "d7", "d5");
  await move(page, "a2", "a3");
  await move(page, "d5", "e4");

  await expect(
    page.locator('.captured-piece-image[src$="/wP.svg"]')
  ).toBeVisible();
});

test("Restart resets the game", async ({ page }) => {
  await move(page, "e2", "e4");

  await page.getByRole("button", {
    name: "Restart",
    exact: true,
  }).click();

  await expect(
    page.getByText("White to move", { exact: true })
  ).toBeVisible();

  await expect(
    page.getByRole("button", { name: /Undo/ })
  ).toBeDisabled();

  await expect(
    page.locator(".captured-piece-image")
  ).toHaveCount(0);
});
async function getExportedPGN(page) {
  const downloadPromise = page.waitForEvent("download");

  await page.getByRole("button", {
    name: /PGN/,
  }).click();

  const download = await downloadPromise;

  expect(download.suggestedFilename()).toMatch(/\.pgn$/);

  const path = await download.path();

  return await readFile(path, "utf8");
}

test("PGN exports an unfinished game", async ({ page }) => {
  await page.goto("/play");

  await move(page, "e2", "e4");
  await move(page, "e7", "e5");

  const pgn = await getExportedPGN(page);

  expect(pgn).toContain('[Event "Local Game"]');
  expect(pgn).toContain('[Result "*"]');
  expect(pgn).toContain("1. e4 e5 *");
});

test("PGN exports correct checkmate result", async ({ page }) => {
  await page.goto("/play");

  await move(page, "f2", "f3");
  await move(page, "e7", "e5");
  await move(page, "g2", "g4");
  await move(page, "d8", "h4");

  await page.getByRole("button", {
    name: "Close result",
    exact: true,
  }).click();

  const pgn = await getExportedPGN(page);

  expect(pgn).toContain('[Result "0-1"]');
  expect(pgn).toContain("Qh4# 0-1");
});

test("PGN exports White resignation correctly", async ({ page }) => {
  await page.goto("/play");

  page.once("dialog", (dialog) => dialog.accept());

  await page.getByRole("button", {
    name: /Resign/,
  }).click();

  await page.getByRole("button", {
    name: "Close result",
    exact: true,
  }).click();

  const pgn = await getExportedPGN(page);

  expect(pgn).toContain('[Result "0-1"]');
  expect(pgn.trim().endsWith("0-1")).toBe(true);
});

test("PGN exports Black resignation correctly", async ({ page }) => {
  await page.goto("/play");

  await move(page, "e2", "e4");

  page.once("dialog", (dialog) => dialog.accept());

  await page.getByRole("button", {
    name: /Resign/,
  }).click();

  await page.getByRole("button", {
    name: "Close result",
    exact: true,
  }).click();

  const pgn = await getExportedPGN(page);

  expect(pgn).toContain('[Result "1-0"]');
  expect(pgn).toContain("1. e4 1-0");
});

test("PGN exports a repetition draw", async ({ page }) => {
  await page.goto("/play");

  for (let i = 0; i < 2; i++) {
    await move(page, "g1", "f3");
    await move(page, "g8", "f6");
    await move(page, "f3", "g1");
    await move(page, "f6", "g8");
  }

  await page.getByRole("button", {
    name: "Close result",
    exact: true,
  }).click();

  const pgn = await getExportedPGN(page);

  expect(pgn).toContain('[Result "1/2-1/2"]');
  expect(pgn.trim().endsWith("1/2-1/2")).toBe(true);
});

test("PGN exports full game during history review", async ({ page }) => {
  await page.goto("/play");

  await move(page, "e2", "e4");
  await move(page, "e7", "e5");
  await move(page, "g1", "f3");

  await page.keyboard.press("ArrowLeft");

  const pgn = await getExportedPGN(page);

  expect(pgn).toContain("1. e4 e5 2. Nf3 *");
});

test("PGN excludes alternative analysis moves", async ({ page }) => {
  await page.goto("/play");

  await move(page, "e2", "e4");

  await page.getByRole("button", {
    name: "Explore Position",
    exact: true,
  }).click();

  await move(page, "d7", "d5");

  const pgn = await getExportedPGN(page);

  expect(pgn).toContain("1. e4 *");
  expect(pgn).not.toContain("d5");
});

test("PGN export does not modify gameplay", async ({ page }) => {
  await page.goto("/play");

  await move(page, "e2", "e4");

  await getExportedPGN(page);

  await expect(
    page.locator(".game-status")
  ).toContainText("Black to move");

  await move(page, "e7", "e5");

  await expect(
    page.locator(".game-status")
  ).toContainText("White to move");

  const pgn = await getExportedPGN(page);

  expect(pgn).toContain("1. e4 e5 *");
});

test("PGN includes computer opponent name", async ({ page }) => {
  await page.goto("/play/computer");

  await page.locator(".bot-card").first().click();

  await page.getByRole("button", {
    name: /Play White/,
  }).click();

  await page.getByRole("button", {
    name: "Start Game",
    exact: true,
  }).click();

  const pgn = await getExportedPGN(page);

  expect(pgn).toContain('[Event "Computer Game"]');
  expect(pgn).toContain('[White "Player"]');
  expect(pgn).toContain('[Black "Beginner (400)"]');
});

test.describe("Mobile PGN export", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });

  test("PGN downloads on mobile", async ({ page }) => {
    await page.goto("/play");

    const downloadPromise = page.waitForEvent("download");

    await page.getByRole("button", {
      name: /PGN/,
    }).tap();

    const download = await downloadPromise;

    expect(download.suggestedFilename()).toMatch(/\.pgn$/);
  });
});
test("Capture ring clears without losing the last move highlight", async ({ page }) => {
  await move(page, "e2", "e4");
  await move(page, "d7", "d5");
  // The outer square holds the board theme. Its child paints move highlights.
  const target = page.locator('[data-square="d5"] > div[style*="background-color"]');
  const pawn = page.locator('[data-square="e4"]');
  await expect(target).toHaveCSS("background-color", "rgba(235, 215, 45, 0.45)");
  await pawn.click();
  await expect(target).toHaveCSS("background-image", /radial-gradient/);
  await pawn.click();
  await expect(target).toHaveCSS("background-image", "none");
  await expect(target).toHaveCSS("background-color", "rgba(235, 215, 45, 0.45)");
});

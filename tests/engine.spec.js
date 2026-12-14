import { test, expect } from "@playwright/test";

async function move(page, from, to) {
  await page.locator(`[data-square="${from}"]`).click();
  await page.locator(`[data-square="${to}"]`).click();
}

async function playMoves(page, moves) {
  for (const [from, to] of moves) {
    await move(page, from, to);
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto("/play");
});

test("White kingside castling works", async ({ page }) => {
  await playMoves(page, [
    ["e2", "e4"],
    ["e7", "e5"],
    ["g1", "f3"],
    ["b8", "c6"],
    ["f1", "c4"],
    ["g8", "f6"],
    ["e1", "g1"],
  ]);

  await expect(
    page.locator('[data-square="g1"] img')
  ).toHaveAttribute("src", /\/wK\.svg$/);

  await expect(
    page.locator('[data-square="f1"] img')
  ).toHaveAttribute("src", /\/wR\.svg$/);
});

test("Castling through occupied squares is rejected", async ({ page }) => {
  await move(page, "e1", "g1");

  await expect(
    page.locator('[data-square="e1"] img')
  ).toHaveAttribute("src", /\/wK\.svg$/);

  await expect(
    page.locator(".game-status")
  ).toContainText("White to move");
});

test("En passant capture works", async ({ page }) => {
  await playMoves(page, [
    ["e2", "e4"],
    ["a7", "a6"],
    ["e4", "e5"],
    ["d7", "d5"],
    ["e5", "d6"],
  ]);

  await expect(
    page.locator('[data-square="d6"] img')
  ).toHaveAttribute("src", /\/wP\.svg$/);

  await expect(
    page.locator('[data-square="d5"] img')
  ).toHaveCount(0);

  await expect(
    page.locator(".captured-piece-image")
  ).toHaveAttribute("src", /\/bP\.svg$/);
});

test("Check is correctly detected", async ({ page }) => {
  await playMoves(page, [
    ["e2", "e4"],
    ["f7", "f6"],
    ["d1", "h5"],
  ]);

  await expect(
    page.locator(".game-status")
  ).toContainText("Black to move — Check");
});

test("Checkmate is correctly detected", async ({ page }) => {
  await playMoves(page, [
    ["f2", "f3"],
    ["e7", "e5"],
    ["g2", "g4"],
    ["d8", "h4"],
  ]);

  await expect(
    page.locator(".game-status")
  ).toContainText("Checkmate — Black wins");

  await expect(
    page.locator(".game-result-popup")
  ).toBeVisible();
});

test("Threefold repetition is detected", async ({ page }) => {
  for (let i = 0; i < 2; i++) {
    await playMoves(page, [
      ["g1", "f3"],
      ["g8", "f6"],
      ["f3", "g1"],
      ["f6", "g8"],
    ]);
  }

  await expect(
    page.locator(".game-status")
  ).toContainText("Draw — Threefold repetition");

  await expect(
    page.locator(".game-result-popup")
  ).toBeVisible();
});

test("Undo correctly reverses castling", async ({ page }) => {
  await playMoves(page, [
    ["e2", "e4"],
    ["e7", "e5"],
    ["g1", "f3"],
    ["b8", "c6"],
    ["f1", "c4"],
    ["g8", "f6"],
    ["e1", "g1"],
  ]);

  await page.getByRole("button", {
    name: /Undo/,
  }).click();

  await expect(
    page.locator('[data-square="e1"] img')
  ).toHaveAttribute("src", /\/wK\.svg$/);

  await expect(
    page.locator('[data-square="h1"] img')
  ).toHaveAttribute("src", /\/wR\.svg$/);
});

test("Undo correctly reverses en passant", async ({ page }) => {
  await playMoves(page, [
    ["e2", "e4"],
    ["a7", "a6"],
    ["e4", "e5"],
    ["d7", "d5"],
    ["e5", "d6"],
  ]);

  await page.getByRole("button", {
    name: /Undo/,
  }).click();

  await expect(
    page.locator('[data-square="e5"] img')
  ).toHaveAttribute("src", /\/wP\.svg$/);

  await expect(
    page.locator('[data-square="d5"] img')
  ).toHaveAttribute("src", /\/bP\.svg$/);

  await expect(
    page.locator(".captured-piece-image")
  ).toHaveCount(0);
});

test("Analysis does not modify the original game", async ({ page }) => {
  await move(page, "e2", "e4");

  await page.getByRole("button", {
    name: "Explore Position",
    exact: true,
  }).click();

  await move(page, "d7", "d5");

  await expect(
    page.locator('[data-square="d5"] img')
  ).toHaveAttribute("src", /\/bP\.svg$/);

  await page.getByRole("button", {
    name: "Return to Original Game",
    exact: true,
  }).click();

  await expect(
    page.locator('[data-square="d7"] img')
  ).toHaveAttribute("src", /\/bP\.svg$/);

  await expect(
    page.locator('[data-square="e4"] img')
  ).toHaveAttribute("src", /\/wP\.svg$/);

  await expect(
    page.locator(".game-status")
  ).toContainText("Black to move");
});

test("Computer Undo works when player is Black", async ({ page }) => {
  await page.goto("/play/computer");

  await page.locator(".bot-card").first().click();

  await page.getByRole("button", {
    name: /Play Black/,
  }).click();

  await page.getByRole("button", {
    name: "Start Game",
    exact: true,
  }).click();

  await expect(
    page.locator(".game-status")
  ).toContainText("Black to move", {
    timeout: 40000,
  });

  await move(page, "e7", "e5");

  await expect(
    page.locator(".game-status")
  ).toContainText("Black to move", {
    timeout: 40000,
  });

  await page.getByRole("button", {
    name: /Undo/,
  }).click();

  await expect(
    page.locator('[data-square="e7"] img')
  ).toHaveAttribute("src", /\/bP\.svg$/);

  await expect(
    page.locator(".game-status")
  ).toContainText("Black to move");

  await expect(
    page.getByRole("button", { name: /Undo/ })
  ).toBeDisabled();
});
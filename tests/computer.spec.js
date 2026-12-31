import { test, expect } from "@playwright/test";

test("Each bot has a name, portrait and visible level on a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/play/computer");
  await expect(page.locator(".bot-card h3")).toHaveText([
    "Beginner", "Novice", "Intermediate", "Hard", "Expert", "Master", "Grandmaster", "Stockfish",
  ]);
  await expect(page.locator(".bot-difficulty")).toHaveText([
    "400", "800", "1200", "1600", "2000", "2400", "2800", "Maximum",
  ]);
  await expect(page.locator(".bot-card svg.bot-avatar")).toHaveCount(8);
  await page.locator(".bot-card").last().click();
  await expect(page.locator(".selected-bot-info")).toContainText("Stockfish · Maximum");
  await expect(page.locator(".bot-card").last()).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

async function move(page, from, to) {
  await page.locator(`[data-square="${from}"]`).click();
  await page.locator(`[data-square="${to}"]`).click();
}

async function startComputer(page, color = "White") {
  await page.goto("/play/computer");

  await page.locator(".bot-card").first().click();

  await page.getByRole("button", {
    name: new RegExp(`Play ${color}`),
  }).click();

  await page.getByRole("button", {
    name: "Start Game",
    exact: true,
  }).click();
}

async function waitForTurn(page, color) {
  await expect(
    page.locator(".game-status")
  ).toContainText(`${color} to move`, {
    timeout: 40000,
  });
}

test("Computer game starts with player as White", async ({ page }) => {
  await startComputer(page, "White");

  await waitForTurn(page, "White");

  await expect(
    page.getByRole("button", { name: /Hint/ })
  ).toBeEnabled();
});

test("Computer automatically responds to White", async ({ page }) => {
  await startComputer(page, "White");

  await move(page, "e2", "e4");

  await waitForTurn(page, "White");

  await expect(
    page.getByRole("button", { name: /Undo/ })
  ).toBeEnabled();
});

test("Computer makes the first move when player is Black", async ({ page }) => {
  await startComputer(page, "Black");

  await waitForTurn(page, "Black");

  await expect(
    page.getByRole("button", { name: /Hint/ })
  ).toBeEnabled();

  await expect(
    page.getByRole("button", { name: /Undo/ })
  ).toBeDisabled();
});

test("Computer Undo reverses player and bot moves", async ({ page }) => {
  await startComputer(page, "White");

  await move(page, "e2", "e4");

  await waitForTurn(page, "White");

  await page.getByRole("button", {
    name: /Undo/,
  }).click();

  await waitForTurn(page, "White");

  await expect(
    page.getByRole("button", { name: /Undo/ })
  ).toBeDisabled();

  // Confirm the pawn has returned to its original square.
  await move(page, "e2", "e4");

  await waitForTurn(page, "White");

  await expect(
    page.getByRole("button", { name: /Undo/ })
  ).toBeEnabled();
});

test("Hint works against computer as White", async ({ page }) => {
  await startComputer(page, "White");

  await page.getByRole("button", {
    name: /Hint/,
  }).click();

  await expect(
    page.locator(".hint-message")
  ).toContainText("Suggested move:", {
    timeout: 20000,
  });

  await waitForTurn(page, "White");
});

test("Hint works against computer as Black", async ({ page }) => {
  await startComputer(page, "Black");

  await waitForTurn(page, "Black");

  await page.getByRole("button", {
    name: /Hint/,
  }).click();

  await expect(
    page.locator(".hint-message")
  ).toContainText("Suggested move:", {
    timeout: 20000,
  });

  await waitForTurn(page, "Black");
});

test("Restart resets computer gameplay", async ({ page }) => {
  await startComputer(page, "White");

  await move(page, "e2", "e4");

  await waitForTurn(page, "White");

  await page.getByRole("button", {
    name: "Restart",
    exact: true,
  }).click();

  await waitForTurn(page, "White");

  await expect(
    page.getByRole("button", { name: /Undo/ })
  ).toBeDisabled();
});

test("Player can change computer opponent", async ({ page }) => {
  await startComputer(page, "White");

  await page.getByRole("button", {
    name: "Change Opponent / Colour",
  }).click();

  await expect(
    page.locator(".bot-card")
  ).toHaveCount(8);

  await expect(
    page.getByRole("button", {
      name: "Start Game",
      exact: true,
    })
  ).toBeVisible();
});

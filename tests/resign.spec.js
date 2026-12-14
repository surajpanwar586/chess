import { test, expect } from "@playwright/test";

async function move(page, from, to) {
  await page.locator(`[data-square="${from}"]`).click();
  await page.locator(`[data-square="${to}"]`).click();
}

async function resign(page, accept = true) {
  page.once("dialog", async (dialog) => {
    if (accept) {
      await dialog.accept();
    } else {
      await dialog.dismiss();
    }
  });

  await page.getByRole("button", {
    name: /Resign/,
  }).click();
}

async function closeResult(page) {
  await page.getByRole("button", {
    name: "Close result",
    exact: true,
  }).click();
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

test.beforeEach(async ({ page }) => {
  await page.goto("/play");
});

test("Resign button is available in a new game", async ({ page }) => {
  await expect(
    page.getByRole("button", { name: /Resign/ })
  ).toBeEnabled();
});

test("White resignation declares Black the winner", async ({ page }) => {
  await resign(page);

  await expect(
    page.locator(".game-result-popup")
  ).toBeVisible();

  await expect(
    page.locator("#result-title")
  ).toHaveText("Black Wins!");

  await expect(
    page.locator(".result-reason")
  ).toHaveText("White resigned");

  await expect(
    page.locator(".result-score")
  ).toHaveText("0 – 1");
});

test("Black resignation declares White the winner", async ({ page }) => {
  await move(page, "e2", "e4");

  await resign(page);

  await expect(
    page.locator("#result-title")
  ).toHaveText("White Wins!");

  await expect(
    page.locator(".result-reason")
  ).toHaveText("Black resigned");

  await expect(
    page.locator(".result-score")
  ).toHaveText("1 – 0");
});

test("Cancelling resignation keeps the game active", async ({ page }) => {
  await resign(page, false);

  await expect(
    page.locator(".game-result-popup")
  ).toHaveCount(0);

  await move(page, "e2", "e4");

  await expect(
    page.locator(".game-status")
  ).toContainText("Black to move");
});

test("Board is locked after resignation", async ({ page }) => {
  await resign(page);
  await closeResult(page);

  await move(page, "e2", "e4");

  await expect(
    page.locator('[data-square="e2"] img')
  ).toHaveAttribute("src", /\/wP\.svg$/);

  await expect(
    page.locator('[data-square="e4"] img')
  ).toHaveCount(0);

  await expect(
    page.locator(".game-status")
  ).toContainText("White resigned — Black wins");
});

test("Undo Hint and Resign are disabled after resignation", async ({ page }) => {
  await resign(page);
  await closeResult(page);

  for (const action of ["Undo", "Hint", "Resign"]) {
    await expect(
      page.getByRole("button", {
        name: new RegExp(action),
      })
    ).toBeDisabled();
  }
});

test("New Game clears resignation", async ({ page }) => {
  await resign(page);

  await page.getByRole("button", {
    name: "New Game",
    exact: true,
  }).click();

  await expect(
    page.locator(".game-result-popup")
  ).toHaveCount(0);

  await expect(
    page.locator(".game-status")
  ).toContainText("White to move");

  await expect(
    page.getByRole("button", { name: /Resign/ })
  ).toBeEnabled();

  await move(page, "e2", "e4");

  await expect(
    page.locator(".game-status")
  ).toContainText("Black to move");
});

test("Restart clears resignation", async ({ page }) => {
  await resign(page);
  await closeResult(page);

  await page.getByRole("button", {
    name: "Restart",
    exact: true,
  }).click();

  await expect(
    page.locator(".game-status")
  ).toContainText("White to move");

  await expect(
    page.getByRole("button", { name: /Hint/ })
  ).toBeEnabled();

  await expect(
    page.getByRole("button", { name: /Resign/ })
  ).toBeEnabled();
});

test("Move history is preserved after resignation", async ({ page }) => {
  await move(page, "e2", "e4");
  await move(page, "e7", "e5");

  await resign(page);

  await page.getByRole("button", {
    name: "Review Game",
    exact: true,
  }).click();

  await expect(
    page.locator(".game-status")
  ).toContainText("Reviewing game");

  await page.keyboard.press("ArrowRight");

  await expect(
    page.locator('[data-square="e4"] img')
  ).toHaveAttribute("src", /\/wP\.svg$/);

  await expect(
    page.locator('[data-square="e5"] img')
  ).toHaveAttribute("src", /\/bP\.svg$/);

  await expect(
    page.locator(".game-status")
  ).toContainText("White resigned — Black wins");
});

test("Computer game resignation works as White", async ({ page }) => {
  await startComputer(page, "White");

  await resign(page);

  await expect(
    page.locator("#result-title")
  ).toHaveText("Black Wins!");

  await expect(
    page.locator(".result-reason")
  ).toHaveText("White resigned");
});

test("Computer game resignation works as Black", async ({ page }) => {
  await startComputer(page, "Black");

  await expect(
    page.locator(".game-status")
  ).toContainText("Black to move", {
    timeout: 40000,
  });

  await resign(page);

  await expect(
    page.locator("#result-title")
  ).toHaveText("White Wins!");

  await expect(
    page.locator(".result-reason")
  ).toHaveText("Black resigned");
});

test("Resign is disabled during analysis", async ({ page }) => {
  await page.getByRole("button", {
    name: "Explore Position",
    exact: true,
  }).click();

  await expect(
    page.getByRole("button", { name: /Resign/ })
  ).toBeDisabled();

  await page.getByRole("button", {
    name: "Return to Original Game",
    exact: true,
  }).click();

  await expect(
    page.getByRole("button", { name: /Resign/ })
  ).toBeEnabled();
});

test("Resign is disabled during history review", async ({ page }) => {
  await move(page, "e2", "e4");

  await page.keyboard.press("ArrowLeft");

  await expect(
    page.getByRole("button", { name: /Resign/ })
  ).toBeDisabled();

  await page.keyboard.press("ArrowRight");

  await expect(
    page.getByRole("button", { name: /Resign/ })
  ).toBeEnabled();
});

test("Resignation clears existing Stockfish Hint", async ({ page }) => {
  await page.getByRole("button", {
    name: /Hint/,
  }).click();

  await expect(
    page.locator(".hint-message")
  ).toContainText("Suggested move:", {
    timeout: 20000,
  });

  await resign(page);
  await closeResult(page);

  await expect(
    page.locator(".hint-message")
  ).toHaveCount(0);
});

test("Resignation cancels an active computer search", async ({ page }) => {
  // Hold the engine script request so the computer
  // cannot finish its move before resignation.
  await page.route(
    "**/engine/stockfish-19-lite-single.js",
    (route) => route.abort()
  );

  await startComputer(page, "White");

  await move(page, "e2", "e4");

  await expect(
    page.locator(".game-status")
  ).toContainText("thinking");

  await resign(page);
  await closeResult(page);

  // Return from history review to the final position.
  await page.keyboard.press("ArrowRight");

  await expect(
    page.locator(".game-status")
  ).toContainText("White resigned — Black wins");

  await expect(
    page.locator('[data-square="e4"] img')
  ).toHaveAttribute("src", /\/wP\.svg$/);

  await expect(
    page.getByRole("button", { name: /Resign/ })
  ).toBeDisabled();
});

test.describe("Mobile resignation", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });

  test("Resign works using mobile touch controls", async ({ page }) => {
    page.once("dialog", (dialog) => dialog.accept());

    await page.getByRole("button", {
      name: /Resign/,
    }).tap();

    await expect(
      page.locator(".game-result-popup")
    ).toBeVisible();

    await expect(
      page.locator("#result-title")
    ).toHaveText("Black Wins!");
  });
});
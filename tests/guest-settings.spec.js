import { openSetting } from "./fixtures/settingsPicker";

import { test, expect } from "@playwright/test";

const defaultSettings = {
  boardTheme: "green",
  pieceTheme: "cburnett",
  soundEnabled: "true",
  showLegalMoves: "true",
};

async function readStoredSettings(page) {
  return page.evaluate(() => ({
    boardTheme: localStorage.getItem("chess-theme"),
    pieceTheme: localStorage.getItem("chess-piece-theme"),
    soundEnabled: localStorage.getItem("chess-sound"),
    showLegalMoves: localStorage.getItem("chess-dots"),
  }));
}

function boardTheme(page, name) {
  return page.getByRole("button", {
    includeHidden: true,
    name,
    exact: true,
  });
}

function pieceTheme(page, name) {
  return page
    .locator(".piece-theme-option")
    .filter({
      has: page.getByText(name, { exact: true }),
    });
}

function soundCheckbox(page) {
  return page.getByRole("checkbox", {
    name: "Sound effects",
  });
}

function dotsCheckbox(page) {
  return page.getByRole("checkbox", {
    name: "Legal move dots",
  });
}

async function move(page, from, to) {
  await page.locator(`[data-square="${from}"]`).click();
  await page.locator(`[data-square="${to}"]`).click();
}

test.describe("Session 25 - Guest Settings Integration", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/play");
    await openSetting(page);

    await expect(
      page.getByText(
        "Settings are saved in this browser.",
        { exact: true }
      )
    ).toBeVisible();

    await expect(soundCheckbox(page)).toBeEnabled();
  });

  // Test 1
  test("guest preferences are saved locally without account requests", async ({
    page,
  }) => {
    const accountRequests = [];

    page.on("request", (request) => {
      if (
        request.url().includes(
          "/rest/v1/user_settings"
        )
      ) {
        accountRequests.push(request.url());
      }
    });

    await openSetting(page, "Board Theme");
    await boardTheme(page, "Gold").click();
    await openSetting(page, "Piece Design");
    await pieceTheme(page, "Merida").click();
    await soundCheckbox(page).uncheck();
    await dotsCheckbox(page).uncheck();

    await expect
      .poll(() => readStoredSettings(page))
      .toEqual({
        boardTheme: "gold",
        pieceTheme: "merida",
        soundEnabled: "false",
        showLegalMoves: "false",
      });

    await expect(
      boardTheme(page, "Gold")
    ).toHaveAttribute("aria-pressed", "true");

    await expect(
      pieceTheme(page, "Merida")
    ).toHaveAttribute("aria-pressed", "true");

    await expect(soundCheckbox(page)).not.toBeChecked();
    await expect(dotsCheckbox(page)).not.toBeChecked();

    expect(accountRequests).toEqual([]);
  });

  // Test 2
  test("sound and legal move preferences survive page reload", async ({
    page,
  }) => {
    await soundCheckbox(page).uncheck();
    await dotsCheckbox(page).uncheck();

    await expect
      .poll(() => readStoredSettings(page))
      .toMatchObject({
        soundEnabled: "false",
        showLegalMoves: "false",
      });

    await page.reload();
    await openSetting(page);

    await expect(
      page.getByText(
        "Settings are saved in this browser.",
        { exact: true }
      )
    ).toBeVisible();

    await expect(soundCheckbox(page)).not.toBeChecked();
    await expect(dotsCheckbox(page)).not.toBeChecked();

    await expect(
      page.getByTitle("Enable sound", {
        exact: true,
      })
    ).toHaveAttribute("aria-pressed", "false");

    await soundCheckbox(page).check();
    await dotsCheckbox(page).check();

    await expect
      .poll(() => readStoredSettings(page))
      .toMatchObject({
        soundEnabled: "true",
        showLegalMoves: "true",
      });

    await page.reload();
    await openSetting(page);

    await expect(soundCheckbox(page)).toBeChecked();
    await expect(dotsCheckbox(page)).toBeChecked();
  });

  // Test 3
  test("reset restores all four preferences without resetting the game or orientation", async ({
    page,
  }) => {
    await openSetting(page, "Board Theme");
    await boardTheme(page, "Midnight").click();
    await openSetting(page, "Piece Design");
    await pieceTheme(page, "Fantasy").click();
    await soundCheckbox(page).uncheck();
    await dotsCheckbox(page).uncheck();

    await page.getByRole("button", {
      name: "Flip board",
      exact: true,
    }).click();

    const orientation = await page.evaluate(() =>
      localStorage.getItem("chess-orientation")
    );

    expect(orientation).toBe("black");

    await move(page, "e2", "e4");

    await expect(
      page.locator('[data-square="e4"] img')
    ).toHaveAttribute(
      "src",
      /\/pieces\/fantasy\/wP\.svg$/
    );

    await page.getByRole("button", {
      name: "Reset to default",
      exact: true,
    }).click();

    await expect
      .poll(() => readStoredSettings(page))
      .toEqual(defaultSettings);

    await expect(
      boardTheme(page, "Classic Green")
    ).toHaveAttribute("aria-pressed", "true");

    await expect(
      pieceTheme(page, "Classic")
    ).toHaveAttribute("aria-pressed", "true");

    await expect(soundCheckbox(page)).toBeChecked();
    await expect(dotsCheckbox(page)).toBeChecked();

    // Confirm the existing game was not restarted.
    await expect(
      page.locator('[data-square="e4"] img')
    ).toHaveAttribute(
      "src",
      /\/pieces\/cburnett\/wP\.svg$/
    );

    // Confirm board orientation was preserved.
    expect(
      await page.evaluate(() =>
        localStorage.getItem("chess-orientation")
      )
    ).toBe(orientation);
  });
});

import { openSetting } from "./fixtures/settingsPicker";

import { test, expect } from "@playwright/test";

import {
  createMockSupabase,
} from "./fixtures/mock-settings-supabase";

const USER_A = "11111111-1111-4111-8111-111111111111";

const USER_B = "22222222-2222-4222-8222-222222222222";

const accountA = {
  board_theme: "gold",
  piece_theme: "merida",
  sound_enabled: false,
  show_legal_moves: false,
};

const accountB = {
  board_theme: "blue",
  piece_theme: "celtic",
  sound_enabled: true,
  show_legal_moves: true,
};

const defaults = {
  board_theme: "green",
  piece_theme: "cburnett",
  sound_enabled: true,
  show_legal_moves: true,
};

async function mock(page, method, ...args) {
  return page.evaluate(
    ({ method, args }) =>
      window.__settingsMock[method](...args),
    { method, args }
  );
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

async function guestStorage(page) {
  return page.evaluate(() => ({
    boardTheme: localStorage.getItem("chess-theme"),
    pieceTheme: localStorage.getItem("chess-piece-theme"),
    soundEnabled: localStorage.getItem("chess-sound"),
    showLegalMoves: localStorage.getItem("chess-dots"),
  }));
}

async function signIn(page, userId) {
  await mock(page, "emit", userId);
  await page.getByText("Settings are saved to your account.", { exact: true }).waitFor({ state: "attached" });
  await openSetting(page);

  await expect(
    page.getByText(
      "Settings are saved to your account.",
      { exact: true }
    )
  ).toBeVisible();

  await expect(
    soundCheckbox(page)
  ).toBeEnabled();
}

test.describe(
  "Session 25 - Account Settings Integration",
  () => {
    test.beforeEach(async ({ page }) => {
      // Replace Supabase only inside the test browser.
      await page.route(
        /\/src\/utils\/supabase\.js(?:\?.*)?$/,
        async (route) => {
          await route.fulfill({
            contentType: "application/javascript",
            body: `
              export const supabase =
                (${createMockSupabase.toString()})();
            `,
          });
        }
      );

      await page.goto("/play");
      await openSetting(page);

      await expect(
        page.getByText(
          "Settings are saved in this browser.",
          { exact: true }
        )
      ).toBeVisible();

      await mock(page, "seed", USER_A, accountA);
      await mock(page, "seed", USER_B, accountB);
    });

    // Test 1
    test("loads saved account settings into the chessboard", async ({
      page,
    }) => {
      await signIn(page, USER_A);

      await expect(
        boardTheme(page, "Gold")
      ).toHaveAttribute("aria-pressed", "true");

      await expect(
        pieceTheme(page, "Merida")
      ).toHaveAttribute("aria-pressed", "true");

      await expect(
        soundCheckbox(page)
      ).not.toBeChecked();

      await expect(
        dotsCheckbox(page)
      ).not.toBeChecked();

      await expect(
        page.locator('[data-square="e2"] img')
      ).toHaveAttribute(
        "src",
        /\/pieces\/merida\/wP\.svg$/
      );

      await expect(
        page.getByTitle("Enable sound", {
          exact: true,
        })
      ).toHaveAttribute("aria-pressed", "false");

      const writes = (
        await mock(page, "getCalls")
      ).filter(
        (call) =>
          call.operation === "save" ||
          call.operation === "initialize"
      );

      // Existing preferences must not be overwritten.
      expect(writes).toEqual([]);
    });

    // Test 2
    test("saves account changes without modifying guest preferences", async ({
      page,
    }) => {
      // Establish independent guest preferences.
      await openSetting(page, "Board Theme");
      await boardTheme(page, "Classic Brown").click();

      await openSetting(page, "Piece Design");
      await pieceTheme(page, "Chessnut").click();

      const originalGuestSettings =
        await guestStorage(page);

      await signIn(page, USER_A);

      // Update all four account preferences.
      await openSetting(page, "Board Theme");
      await boardTheme(page, "Midnight").click();

      await openSetting(page, "Piece Design");
      await pieceTheme(page, "Fantasy").click();

      await soundCheckbox(page).check();

      await dotsCheckbox(page).check();

      await expect
        .poll(() => mock(page, "getRow", USER_A))
        .toEqual({
          board_theme: "midnight",
          piece_theme: "fantasy",
          sound_enabled: true,
          show_legal_moves: true,
        });

      await expect(
        page.getByText("Settings saved", {
          exact: true,
        })
      ).toBeVisible();

      // Signed-in settings must not overwrite
      // the browser's original guest preferences.
      expect(
        await guestStorage(page)
      ).toEqual(originalGuestSettings);

      // Logout using the actual website button.
      await page.getByRole("button", {
        name: "Logout",
        exact: true,
      }).click();
      await page.getByText("Settings are saved in this browser.", { exact: true }).waitFor({ state: "attached" });
      await openSetting(page);

      await expect(
        page.getByText(
          "Settings are saved in this browser.",
          { exact: true }
        )
      ).toBeVisible();

      await expect(
        boardTheme(page, "Classic Brown")
      ).toHaveAttribute("aria-pressed", "true");

      await expect(
        pieceTheme(page, "Chessnut")
      ).toHaveAttribute("aria-pressed", "true");

      expect(
        await guestStorage(page)
      ).toEqual(originalGuestSettings);
    });

    // Test 3
    test("resets account preferences in one update and preserves another account", async ({
      page,
    }) => {
      const originalGuestSettings =
        await guestStorage(page);

      await signIn(page, USER_A);

      await page.getByRole("button", {
        name: "Reset to default",
        exact: true,
      }).click();

      await expect
        .poll(() => mock(page, "getRow", USER_A))
        .toEqual(defaults);

      await expect(
        page.getByText("Settings saved", {
          exact: true,
        })
      ).toBeVisible();

      await expect(
        boardTheme(page, "Classic Green")
      ).toHaveAttribute("aria-pressed", "true");

      await expect(
        pieceTheme(page, "Classic")
      ).toHaveAttribute("aria-pressed", "true");

      await expect(
        soundCheckbox(page)
      ).toBeChecked();

      await expect(
        dotsCheckbox(page)
      ).toBeChecked();

      const saves = (
        await mock(page, "getCalls")
      ).filter(
        (call) => call.operation === "save"
      );

      // All four preferences must be reset
      // through one database update.
      expect(saves).toHaveLength(1);

      expect(saves[0].userId).toBe(USER_A);

      expect(saves[0].patch).toEqual(defaults);

      expect(
        await mock(page, "getRow", USER_B)
      ).toEqual(accountB);

      expect(
        await guestStorage(page)
      ).toEqual(originalGuestSettings);

      // Switch to a different account.
      await signIn(page, USER_B);

      await expect(
        boardTheme(page, "Ocean Blue")
      ).toHaveAttribute("aria-pressed", "true");

      await expect(
        pieceTheme(page, "Celtic")
      ).toHaveAttribute("aria-pressed", "true");

      expect(
        await mock(page, "getRow", USER_A)
      ).toEqual(defaults);

      expect(
        await mock(page, "getRow", USER_B)
      ).toEqual(accountB);
    });

    
    // Test 4
    test("disables settings while loading and recovers from a load failure", async ({
      page,
    }) => {
      await mock(page, "holdNext", "load", USER_A);

      await mock(
        page,
        "failNext",
        "load",
        "Unable to retrieve settings"
      );

      await mock(page, "emit", USER_A);

      await expect
        .poll(() => mock(page, "isBlocked"))
        .toBe(true);
      await openSetting(page);

      await expect(
        page.getByText("Loading settings...", {
          exact: true,
        })
      ).toBeVisible();

      // Settings must not be editable during loading.
      await expect(
        boardTheme(page, "Gold")
      ).toBeDisabled();

      await expect(
        pieceTheme(page, "Merida")
      ).toBeDisabled();

      await expect(
        soundCheckbox(page)
      ).toBeDisabled();

      await expect(
        dotsCheckbox(page)
      ).toBeDisabled();

      await expect(
        page.getByRole("button", {
          name: "Reset to default",
          exact: true,
        })
      ).toBeDisabled();

      await expect(
        page.getByTitle("Mute sound", {
          exact: true,
        })
      ).toBeDisabled();

      await mock(page, "release");

      await expect(
        page.locator(".settings-sync").getByRole("alert")
      ).toHaveText("Unable to retrieve settings");

      await expect(
        boardTheme(page, "Gold")
      ).toBeDisabled();

      await page.getByRole("button", {
        name: "Retry loading",
        exact: true,
      }).click();

      await expect(
        page.getByText(
          "Settings are saved to your account.",
          { exact: true }
        )
      ).toBeVisible();

      await expect(
        boardTheme(page, "Gold")
      ).toBeEnabled();

      await expect(
        boardTheme(page, "Gold")
      ).toHaveAttribute("aria-pressed", "true");

      await expect(
        pieceTheme(page, "Merida")
      ).toHaveAttribute("aria-pressed", "true");

      await expect(
        page.getByRole("button", {
          name: "Retry loading",
          exact: true,
        })
      ).toHaveCount(0);

      // Loading and retrying must not overwrite settings.
      expect(
        await mock(page, "getRow", USER_A)
      ).toEqual(accountA);
    });

    // Test 5
    test("shows saving feedback and recovers from an account save failure", async ({
      page,
    }) => {
      await signIn(page, USER_A);

      await mock(page, "holdNext", "save", USER_A);

      await mock(
        page,
        "failNext",
        "save",
        "Unable to save preferences"
      );

      await openSetting(page, "Board Theme");
      await boardTheme(page, "Midnight").click();

      await expect
        .poll(() => mock(page, "isBlocked"))
        .toBe(true);

      await expect(
        page.getByText("Saving settings...", {
          exact: true,
        })
      ).toBeVisible();

      // The interface updates immediately.
      await expect(
        boardTheme(page, "Midnight")
      ).toHaveAttribute("aria-pressed", "true");

      await mock(page, "release");

      await expect(
        page.locator(".settings-sync").getByRole("alert")
      ).toHaveText("Unable to save preferences");

      // The selected theme remains unchanged.
      await expect(
        boardTheme(page, "Midnight")
      ).toHaveAttribute("aria-pressed", "true");

      // The simulated database still has the old value.
      expect(
        await mock(page, "getRow", USER_A)
      ).toEqual(accountA);

      await page.getByRole("button", {
        name: "Retry saving",
        exact: true,
      }).click();

      await expect(
        page.getByText("Settings saved", {
          exact: true,
        })
      ).toBeVisible();

      expect(
        await mock(page, "getRow", USER_A)
      ).toEqual({
        ...accountA,
        board_theme: "midnight",
      });

      await expect(
        page.getByRole("button", {
          name: "Retry saving",
          exact: true,
        })
      ).toHaveCount(0);
    });

    // Test 6
    test("shows guest storage errors and allows retry", async ({
      page,
    }) => {
      await page.evaluate(() => {
        window.__originalSetItem =
          Storage.prototype.setItem;

        Storage.prototype.setItem = function () {
          throw new Error("Storage unavailable");
        };
      });

      await openSetting(page, "Board Theme");
      await boardTheme(page, "Midnight").click();

      await expect(
        page.locator(".settings-sync").getByRole("alert")
      ).toHaveText(
        "Unable to save settings in this browser."
      );

      await expect(
        boardTheme(page, "Midnight")
      ).toHaveAttribute("aria-pressed", "true");

      await page.evaluate(() => {
        Storage.prototype.setItem =
          window.__originalSetItem;
      });

      await page.getByRole("button", {
        name: "Retry saving",
        exact: true,
      }).click();

      await expect(
        page.getByRole("button", {
          name: "Retry saving",
          exact: true,
        })
      ).toHaveCount(0);

      await expect
        .poll(() => guestStorage(page))
        .toMatchObject({
          boardTheme: "midnight",
        });

      expect(
        await mock(page, "getCalls")
      ).toEqual([]);
    });

    // Test 7
    test("shares guest preferences between local and computer play", async ({
      page,
    }) => {
      // Configure preferences in local play.
      await openSetting(page, "Board Theme");
      await boardTheme(page, "Gold").click();
      await openSetting(page, "Piece Design");
      await pieceTheme(page, "Merida").click();
      await soundCheckbox(page).uncheck();
      await dotsCheckbox(page).uncheck();

      await page.getByRole("button", {
        name: "Flip board",
        exact: true,
      }).click();

      expect(
        await page.evaluate(() =>
          localStorage.getItem("chess-orientation")
        )
      ).toBe("black");

      // Open computer play.
      await page.goto("/play/computer");

      await page.getByRole("button", {
        name: "Start Game",
        exact: true,
      }).click();
      await openSetting(page);

      await expect(
        boardTheme(page, "Gold")
      ).toHaveAttribute("aria-pressed", "true");

      await expect(
        pieceTheme(page, "Merida")
      ).toHaveAttribute("aria-pressed", "true");

      await expect(
        soundCheckbox(page)
      ).not.toBeChecked();

      await expect(
        dotsCheckbox(page)
      ).not.toBeChecked();

      await expect(
        page.locator('[data-square="e2"] img')
      ).toHaveAttribute(
        "src",
        /\/pieces\/merida\/wP\.svg$/
      );

      // Change preferences in computer mode.
      await openSetting(page, "Board Theme");
      await boardTheme(page, "Midnight").click();
      await openSetting(page, "Piece Design");
      await pieceTheme(page, "Fantasy").click();
      await soundCheckbox(page).check();
      await dotsCheckbox(page).check();

      await expect
        .poll(() => guestStorage(page))
        .toEqual({
          boardTheme: "midnight",
          pieceTheme: "fantasy",
          soundEnabled: "true",
          showLegalMoves: "true",
        });

      // Return to local play.
      await page.goto("/play");
      await openSetting(page);

      await expect(
        boardTheme(page, "Midnight")
      ).toHaveAttribute("aria-pressed", "true");

      await expect(
        pieceTheme(page, "Fantasy")
      ).toHaveAttribute("aria-pressed", "true");

      await expect(
        soundCheckbox(page)
      ).toBeChecked();

      await expect(
        dotsCheckbox(page)
      ).toBeChecked();

      // Computer mode must not overwrite
      // the local board orientation.
      expect(
        await page.evaluate(() =>
          localStorage.getItem("chess-orientation")
        )
      ).toBe("black");

      expect(
        await mock(page, "getCalls")
      ).toEqual([]);
    });

    // Test 8
    test("shares account preferences with computer play without restarting the game", async ({
      page,
    }) => {
      const originalGuestSettings =
        await guestStorage(page);

      await signIn(page, USER_A);

      // Change account settings in local play.
      await openSetting(page, "Board Theme");
      await boardTheme(page, "Midnight").click();

      await expect(
        page.getByText("Settings saved", {
          exact: true,
        })
      ).toBeVisible();

      // Navigate within React Router without
      // recreating the simulated database.
      await page.evaluate(() => {
        window.history.pushState(
          window.history.state,
          "",
          "/play/computer"
        );

        window.dispatchEvent(
          new PopStateEvent("popstate", {
            state: window.history.state,
          })
        );
      });

      await page.getByRole("button", {
        name: "Start Game",
        exact: true,
      }).click();
      await openSetting(page);

      await expect(
        page.getByText(
          "Settings are saved to your account.",
          { exact: true }
        )
      ).toBeVisible();

      await expect(
        boardTheme(page, "Midnight")
      ).toHaveAttribute("aria-pressed", "true");

      await expect(
        pieceTheme(page, "Merida")
      ).toHaveAttribute("aria-pressed", "true");

      await expect(
        soundCheckbox(page)
      ).not.toBeChecked();

      await expect(
        dotsCheckbox(page)
      ).not.toBeChecked();

      // Play the first move.
      await page.locator(
        '[data-square="e2"]'
      ).click();

      await page.locator(
        '[data-square="e4"]'
      ).click();

      await expect(
        page.locator('[data-square="e4"] img')
      ).toHaveAttribute(
        "src",
        /\/pieces\/merida\/wP\.svg$/
      );

      // Modify preferences during the game.
      await openSetting(page, "Board Theme");
      await boardTheme(page, "Ocean Blue").click();
      await openSetting(page, "Piece Design");
      await pieceTheme(page, "Fantasy").click();

      await expect
        .poll(() => mock(page, "getRow", USER_A))
        .toEqual({
          ...accountA,
          board_theme: "blue",
          piece_theme: "fantasy",
        });

      await expect(
        page.getByText("Settings saved", {
          exact: true,
        })
      ).toBeVisible();

      // The existing move must be preserved.
      await expect(
        page.locator('[data-square="e4"] img')
      ).toHaveAttribute(
        "src",
        /\/pieces\/fantasy\/wP\.svg$/
      );

      // Guest preferences must remain unchanged.
      expect(
        await guestStorage(page)
      ).toEqual(originalGuestSettings);

      // Another user's account remains unchanged.
      expect(
        await mock(page, "getRow", USER_B)
      ).toEqual(accountB);
    });



  }
);


import { test, expect } from "@playwright/test";
import { createMockSupabase } from "./fixtures/mock-settings-supabase";

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";

const defaults = {
  boardTheme: "green",
  pieceTheme: "cburnett",
  soundEnabled: true,
  showLegalMoves: true,
};

const accountA = {
  board_theme: "gold",
  piece_theme: "merida",
  sound_enabled: false,
  show_legal_moves: true,
};

const accountB = {
  board_theme: "blue",
  piece_theme: "celtic",
  sound_enabled: true,
  show_legal_moves: false,
};

// Simulated Supabase client, executed inside the browser.


// Call a simulated database operation.
async function mock(page, method, ...args) {
  return page.evaluate(
    ({ method, args }) =>
      window.__settingsMock[method](...args),
    { method, args }
  );
}

// Call the actual React provider's functions.
async function action(page, method, ...args) {
  return page.evaluate(
    ({ method, args }) =>
      window.__settingsActions[method](...args),
    { method, args }
  );
}

// Read the current React context state.
async function state(page) {
  const text = await page
    .getByTestId("settings-state")
    .textContent();

  return JSON.parse(text);
}

async function expectState(page, expected) {
  await expect
    .poll(() => state(page))
    .toMatchObject(expected);
}

async function signIn(page, userId) {
  await mock(page, "emit", userId);

  await expectState(page, {
    userId,
    settingsStatus: "ready",
  });
}

test.describe("Session 25 - Settings Context", () => {
  test.beforeEach(async ({ page }) => {
    // Replace the Supabase module only in this test browser.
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

    await page.goto(
      "/tests/fixtures/settings-context.html"
    );

    await expectState(page, {
      authReady: true,
      isAuthenticated: false,
      settingsStatus: "ready",
      settings: defaults,
    });
  });

  // Test 1
  test("saves guest settings and preserves orientation", async ({
    page,
  }) => {
    await page.evaluate(() => {
      localStorage.setItem(
        "chess-orientation",
        "black"
      );
    });

    await action(page, "updateSettings", {
      boardTheme: "midnight",
      pieceTheme: "fantasy",
      soundEnabled: false,
      showLegalMoves: false,
    });

    await expectState(page, {
      settings: {
        boardTheme: "midnight",
        pieceTheme: "fantasy",
        soundEnabled: false,
        showLegalMoves: false,
      },
    });

    const stored = await page.evaluate(() => ({
      theme: localStorage.getItem("chess-theme"),
      pieces: localStorage.getItem("chess-piece-theme"),
      sound: localStorage.getItem("chess-sound"),
      dots: localStorage.getItem("chess-dots"),
      orientation: localStorage.getItem("chess-orientation"),
    }));

    expect(stored).toEqual({
      theme: "midnight",
      pieces: "fantasy",
      sound: "false",
      dots: "false",
      orientation: "black",
    });

    expect(await mock(page, "getCalls")).toEqual([]);

    // Strict Mode must leave only one active listener.
    expect(await mock(page, "listenerCount")).toBe(1);
  });

  // Test 2
  test("initializes new accounts from guest preferences", async ({
    page,
  }) => {
    await action(page, "updateSettings", {
      boardTheme: "brown",
      pieceTheme: "chessnut",
      soundEnabled: false,
    });

    await signIn(page, USER_A);

    await expectState(page, {
      settings: {
        boardTheme: "brown",
        pieceTheme: "chessnut",
        soundEnabled: false,
        showLegalMoves: true,
      },
    });

    expect(await mock(page, "getRow", USER_A)).toEqual({
      board_theme: "brown",
      piece_theme: "chessnut",
      sound_enabled: false,
      show_legal_moves: true,
    });
  });

  // Test 3
  test("isolates accounts and restores guest settings", async ({
    page,
  }) => {
    await action(page, "updateSettings", {
      boardTheme: "brown",
    });

    await mock(page, "seed", USER_A, accountA);
    await mock(page, "seed", USER_B, accountB);

    await signIn(page, USER_A);

    await expectState(page, {
      settings: {
        boardTheme: "gold",
        pieceTheme: "merida",
      },
    });

    await action(page, "updateSettings", {
      boardTheme: "midnight",
    });

    await expectState(page, {
      saveStatus: "saved",
    });

    await signIn(page, USER_B);

    await expectState(page, {
      settings: {
        boardTheme: "blue",
        pieceTheme: "celtic",
      },
    });

    expect(
      await mock(page, "getRow", USER_B)
    ).toEqual(accountB);

    await mock(page, "emit", null, "SIGNED_OUT");

    await expectState(page, {
      isAuthenticated: false,
      settings: {
        ...defaults,
        boardTheme: "brown",
      },
    });

    expect(
      await page.evaluate(() =>
        localStorage.getItem("chess-theme")
      )
    ).toBe("brown");
  });

  // Test 4
  test("does not reload settings on token refresh", async ({
    page,
  }) => {
    await mock(page, "seed", USER_A, accountA);
    await signIn(page, USER_A);

    const before = await mock(page, "getCalls");

    await mock(
      page,
      "emit",
      USER_A,
      "TOKEN_REFRESHED"
    );

    await expectState(page, {
      settingsStatus: "ready",
      userId: USER_A,
      settings: { boardTheme: "gold" },
    });

    expect(await mock(page, "getCalls")).toEqual(before);
  });

  // Test 5
  test("serializes rapid settings changes", async ({
    page,
  }) => {
    await mock(page, "seed", USER_A, accountA);
    await signIn(page, USER_A);

    await mock(page, "holdNext", "save", USER_A);

    await action(page, "updateSettings", {
      boardTheme: "brown",
    });

    await expect
      .poll(() => mock(page, "isBlocked"))
      .toBe(true);

    await action(page, "updateSettings", {
      boardTheme: "blue",
    });

    await action(page, "updateSettings", {
      boardTheme: "midnight",
      pieceTheme: "fantasy",
    });

    await expectState(page, {
      settings: {
        boardTheme: "midnight",
        pieceTheme: "fantasy",
      },
      saveStatus: "saving",
    });

    const pendingCalls = (
      await mock(page, "getCalls")
    ).filter((call) => call.operation === "save");

    expect(pendingCalls).toHaveLength(1);

    await mock(page, "release");

    await expectState(page, {
      saveStatus: "saved",
    });

    expect(await mock(page, "getRow", USER_A)).toEqual({
      ...accountA,
      board_theme: "midnight",
      piece_theme: "fantasy",
    });

    const saves = (
      await mock(page, "getCalls")
    ).filter((call) => call.operation === "save");

    expect(saves).toHaveLength(2);
  });

  // Test 6
  test("recovers from failed account loading", async ({
    page,
  }) => {
    await mock(page, "seed", USER_A, accountA);

    await mock(
      page,
      "failNext",
      "load",
      "Network unavailable"
    );

    await mock(page, "emit", USER_A);

    await expectState(page, {
      settingsStatus: "error",
      settingsError: "Network unavailable",
      canEditSettings: false,
    });

    expect(
      await action(page, "updateSettings", {
        boardTheme: "blue",
      })
    ).toBe(false);

    await action(page, "retrySettingsLoad");

    await expectState(page, {
      settingsStatus: "ready",
      settingsError: "",
      canEditSettings: true,
      settings: {
        boardTheme: "gold",
      },
    });
  });

  // Test 7
  test("preserves failed account changes and retries saving", async ({
    page,
  }) => {
    await mock(page, "seed", USER_A, accountA);
    await signIn(page, USER_A);

    await mock(
      page,
      "failNext",
      "save",
      "Save failed"
    );

    await action(page, "updateSettings", {
      boardTheme: "grey",
      soundEnabled: true,
    });

    await expectState(page, {
      saveStatus: "error",
      saveError: "Save failed",
      settings: {
        boardTheme: "grey",
        soundEnabled: true,
      },
    });

    expect(
      await mock(page, "getRow", USER_A)
    ).toEqual(accountA);

    await action(page, "retrySettingsSave");

    await expectState(page, {
      saveStatus: "saved",
      saveError: "",
    });

    expect(await mock(page, "getRow", USER_A)).toEqual({
      ...accountA,
      board_theme: "grey",
      sound_enabled: true,
    });
  });

  // Test 8
  test("ignores outdated account loading responses", async ({
    page,
  }) => {
    await mock(page, "seed", USER_A, accountA);
    await mock(page, "seed", USER_B, accountB);

    await mock(page, "holdNext", "load", USER_A);

    await mock(page, "emit", USER_A);

    await expect
      .poll(() => mock(page, "isBlocked"))
      .toBe(true);

    await signIn(page, USER_B);

    await expectState(page, {
      settings: {
        boardTheme: "blue",
        pieceTheme: "celtic",
      },
    });

    await mock(page, "release");

    await expect
      .poll(() => mock(page, "getFinished"))
      .toContainEqual({
        operation: "load",
        userId: USER_A,
      });

    await expectState(page, {
      userId: USER_B,
      settings: {
        boardTheme: "blue",
        pieceTheme: "celtic",
      },
    });
  });

  // Test 9
  test("ignores outdated save responses after logout", async ({
    page,
  }) => {
    await mock(page, "seed", USER_A, accountA);
    await signIn(page, USER_A);

    await mock(page, "holdNext", "save", USER_A);

    await action(page, "updateSettings", {
      boardTheme: "midnight",
    });

    await expect
      .poll(() => mock(page, "isBlocked"))
      .toBe(true);

    await mock(page, "emit", null, "SIGNED_OUT");

    await expectState(page, {
      isAuthenticated: false,
      settings: defaults,
    });

    await mock(page, "release");

    await expect
      .poll(() => mock(page, "getFinished"))
      .toContainEqual({
        operation: "save",
        userId: USER_A,
      });

    await expectState(page, {
      isAuthenticated: false,
      settings: defaults,
      saveStatus: "idle",
    });

    expect(
      await page.evaluate(() =>
        localStorage.getItem("chess-theme")
      )
    ).toBeNull();
  });

  // Test 10
  test("recovers from guest storage write failures", async ({
    page,
  }) => {
    await page.evaluate(() => {
      window.__originalSetItem =
        Storage.prototype.setItem;

      Storage.prototype.setItem = function () {
        throw new Error("Storage unavailable");
      };
    });

    await action(page, "updateSettings", {
      boardTheme: "gold",
    });

    await expectState(page, {
      settingsStatus: "ready",
      settingsError: "",
      saveStatus: "error",
      settings: {
        boardTheme: "gold",
      },
    });

    await page.evaluate(() => {
      Storage.prototype.setItem =
        window.__originalSetItem;
    });

    await action(page, "retrySettingsSave");

    await expectState(page, {
      saveStatus: "idle",
      saveError: "",
      settings: {
        boardTheme: "gold",
      },
    });

    expect(
      await page.evaluate(() =>
        localStorage.getItem("chess-theme")
      )
    ).toBe("gold");
  });
});

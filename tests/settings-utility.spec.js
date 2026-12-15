
import { test, expect } from "@playwright/test";

const defaults = {
  boardTheme: "green",
  pieceTheme: "cburnett",
  soundEnabled: true,
  showLegalMoves: true,
};

test.describe("Session 25 - Settings Utility", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");

    await page.evaluate(async (path) => {
      window.__settingsTest = await import(path);
    }, "/src/utils/settings.js");
  });

  // Test 1
  test("returns correct default settings", async ({ page }) => {
    const result = await page.evaluate(() => ({
      defaults: window.__settingsTest.DEFAULT_SETTINGS,
      normalized: window.__settingsTest.normalizeSettings(),
    }));

    expect(result.defaults).toEqual(defaults);
    expect(result.normalized).toEqual(defaults);
  });

  // Test 2
  test("accepts all six board themes", async ({ page }) => {
    const themes = [
      "green",
      "brown",
      "blue",
      "midnight",
      "gold",
      "grey",
    ];

    const result = await page.evaluate((themes) => {
      return themes.map(
        (theme) =>
          window.__settingsTest.normalizeSettings({
            boardTheme: theme,
          }).boardTheme
      );
    }, themes);

    expect(result).toEqual(themes);
  });

  // Test 3
  test("accepts all six piece themes", async ({ page }) => {
    const themes = [
      "cburnett",
      "chessnut",
      "merida",
      "fantasy",
      "spatial",
      "celtic",
    ];

    const result = await page.evaluate((themes) => {
      return themes.map(
        (theme) =>
          window.__settingsTest.normalizeSettings({
            pieceTheme: theme,
          }).pieceTheme
      );
    }, themes);

    expect(result).toEqual(themes);
  });

  // Test 4
  test("rejects invalid board themes", async ({ page }) => {
    const result = await page.evaluate(() => {
      return [
        "invalid",
        "",
        null,
        123,
        "__proto__",
        "constructor",
      ].map(
        (value) =>
          window.__settingsTest.normalizeSettings({
            boardTheme: value,
          }).boardTheme
      );
    });

    expect(result).toEqual(Array(6).fill("green"));
  });

  // Test 5
  test("rejects invalid piece themes", async ({ page }) => {
    const result = await page.evaluate(() => {
      return [
        "invalid",
        "",
        null,
        123,
        "__proto__",
        "constructor",
      ].map(
        (value) =>
          window.__settingsTest.normalizeSettings({
            pieceTheme: value,
          }).pieceTheme
      );
    });

    expect(result).toEqual(Array(6).fill("cburnett"));
  });

  // Test 6
  test("validates boolean preferences", async ({ page }) => {
    const result = await page.evaluate(() => {
      const normalize =
        window.__settingsTest.normalizeSettings;

      return [
        normalize({
          soundEnabled: false,
          showLegalMoves: false,
        }),
        normalize({
          soundEnabled: true,
          showLegalMoves: true,
        }),
        normalize({
          soundEnabled: "false",
          showLegalMoves: 0,
        }),
      ];
    });

    expect(result[0]).toEqual({
      ...defaults,
      soundEnabled: false,
      showLegalMoves: false,
    });

    expect(result[1]).toEqual(defaults);
    expect(result[2]).toEqual(defaults);
  });

  // Test 7
  test("loads existing guest preferences", async ({ page }) => {
    const result = await page.evaluate(() => {
      localStorage.setItem("chess-theme", "gold");
      localStorage.setItem("chess-piece-theme", "merida");
      localStorage.setItem("chess-sound", "false");
      localStorage.setItem("chess-dots", "false");

      return window.__settingsTest.readGuestSettings();
    });

    expect(result).toEqual({
      boardTheme: "gold",
      pieceTheme: "merida",
      soundEnabled: false,
      showLegalMoves: false,
    });
  });

  // Test 8
  test("saves guest preferences correctly", async ({ page }) => {
    const result = await page.evaluate(() => {
      const saved =
        window.__settingsTest.writeGuestSettings({
          boardTheme: "midnight",
          pieceTheme: "celtic",
          soundEnabled: false,
          showLegalMoves: true,
        });

      return {
        saved,
        boardTheme: localStorage.getItem("chess-theme"),
        pieceTheme: localStorage.getItem("chess-piece-theme"),
        soundEnabled: localStorage.getItem("chess-sound"),
        showLegalMoves: localStorage.getItem("chess-dots"),
      };
    });

    expect(result).toEqual({
      saved: true,
      boardTheme: "midnight",
      pieceTheme: "celtic",
      soundEnabled: "false",
      showLegalMoves: "true",
    });
  });

  // Test 9
  test("does not modify board orientation", async ({ page }) => {
    const result = await page.evaluate(() => {
      localStorage.setItem("chess-orientation", "black");

      window.__settingsTest.writeGuestSettings({
        boardTheme: "blue",
        pieceTheme: "fantasy",
        soundEnabled: false,
        showLegalMoves: false,
        boardOrientation: "white",
      });

      const orientationAfterSave =
        localStorage.getItem("chess-orientation");

      window.__settingsTest.writeGuestSettings(
        window.__settingsTest.DEFAULT_SETTINGS
      );

      return {
        orientationAfterSave,
        orientationAfterReset:
          localStorage.getItem("chess-orientation"),
        settings: window.__settingsTest.readGuestSettings(),
      };
    });

    expect(result.orientationAfterSave).toBe("black");
    expect(result.orientationAfterReset).toBe("black");
    expect(result.settings).toEqual(defaults);
  });

  // Test 10
  test("handles missing localStorage values", async ({ page }) => {
    const result = await page.evaluate(() => {
      for (const key of Object.values(
        window.__settingsTest.SETTINGS_KEYS
      )) {
        localStorage.removeItem(key);
      }

      return window.__settingsTest.readGuestSettings();
    });

    expect(result).toEqual(defaults);
  });

  // Test 11
  test("handles storage read failures", async ({ page }) => {
    const result = await page.evaluate(() => {
      const brokenStorage = {
        getItem() {
          throw new Error("Storage unavailable");
        },
      };

      return window.__settingsTest.readGuestSettings(
        brokenStorage
      );
    });

    expect(result).toEqual(defaults);
  });

  // Test 12
  test("handles storage write failures", async ({ page }) => {
    const result = await page.evaluate(() => {
      const brokenStorage = {
        setItem() {
          throw new Error("Storage unavailable");
        },
      };

      return window.__settingsTest.writeGuestSettings(
        window.__settingsTest.DEFAULT_SETTINGS,
        brokenStorage
      );
    });

    expect(result).toBe(false);
  });
});

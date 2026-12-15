
import { boardThemes } from "./boardThemes";
import { pieceThemes } from "./pieceThemes";

// Default settings shared by guests and accounts.
export const DEFAULT_SETTINGS = Object.freeze({
  boardTheme: "green",
  pieceTheme: "cburnett",
  soundEnabled: true,
  showLegalMoves: true,
});

// Preserve existing localStorage keys.
export const SETTINGS_KEYS = Object.freeze({
  boardTheme: "chess-theme",
  pieceTheme: "chess-piece-theme",
  soundEnabled: "chess-sound",
  showLegalMoves: "chess-dots",
});

// Validate settings and replace invalid values.
export function normalizeSettings(settings = {}) {
  return {
    boardTheme:
      typeof settings?.boardTheme === "string" &&
      Object.hasOwn(boardThemes, settings.boardTheme)
        ? settings.boardTheme
        : DEFAULT_SETTINGS.boardTheme,

    pieceTheme:
      typeof settings?.pieceTheme === "string" &&
      Object.hasOwn(pieceThemes, settings.pieceTheme)
        ? settings.pieceTheme
        : DEFAULT_SETTINGS.pieceTheme,

    soundEnabled:
      typeof settings?.soundEnabled === "boolean"
        ? settings.soundEnabled
        : DEFAULT_SETTINGS.soundEnabled,

    showLegalMoves:
      typeof settings?.showLegalMoves === "boolean"
        ? settings.showLegalMoves
        : DEFAULT_SETTINGS.showLegalMoves,
  };
}

// Read existing guest preferences from localStorage.
export function readGuestSettings(storage) {
  try {
    const local = storage ?? window.localStorage;

    return normalizeSettings({
      boardTheme: local.getItem(SETTINGS_KEYS.boardTheme),
      pieceTheme: local.getItem(SETTINGS_KEYS.pieceTheme),
      soundEnabled:
        local.getItem(SETTINGS_KEYS.soundEnabled) !== "false",
      showLegalMoves:
        local.getItem(SETTINGS_KEYS.showLegalMoves) !== "false",
    });
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

// Save guest preferences without changing board orientation.
export function writeGuestSettings(settings, storage) {
  const safeSettings = normalizeSettings(settings);

  try {
    const local = storage ?? window.localStorage;

    local.setItem(
      SETTINGS_KEYS.boardTheme,
      safeSettings.boardTheme
    );

    local.setItem(
      SETTINGS_KEYS.pieceTheme,
      safeSettings.pieceTheme
    );

    local.setItem(
      SETTINGS_KEYS.soundEnabled,
      String(safeSettings.soundEnabled)
    );

    local.setItem(
      SETTINGS_KEYS.showLegalMoves,
      String(safeSettings.showLegalMoves)
    );

    return true;
  } catch {
    return false;
  }
}

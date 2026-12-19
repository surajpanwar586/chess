import { Chess } from "chess.js";

const VERSION = 1;
const MAX_PLIES = 20000;
const squarePattern = /^[a-h][1-8]$/;
const promotionPattern = /^[qrbn]$/;

// Browser-local separation, not a server-side security boundary.
export function gameStorageKey(userId, mode) {
  const owner = userId == null ? "guest" : `user:${encodeURIComponent(userId)}`;
  return `chess-game:v1:${owner}:${mode}`;
}

function validMetadata(mode, playerColor, botId) {
  return mode === "local" || (
    mode === "computer" && (playerColor === "w" || playerColor === "b") &&
    ((typeof botId === "string" && botId.length > 0) || Number.isSafeInteger(botId))
  );
}

// Replay every legal move from the standard starting position. Unlike FEN
// alone, this restores captures, repetition counts, undo and move history.
export function readSavedGame(key, mode, storage) {
  try {
    const raw = (storage ?? globalThis.localStorage).getItem(key);
    if (!raw || raw.length > 2000000) return null;
    const record = JSON.parse(raw);
    if (!record || record.version !== VERSION || record.mode !== mode ||
      !validMetadata(mode, record.playerColor, record.botId) ||
      !Array.isArray(record.moves) || record.moves.length > MAX_PLIES ||
      (mode === "local" && record.moves.length === 0) ||
      typeof record.fen !== "string") return null;

    const game = new Chess();
    for (const move of record.moves) {
      if (!move || typeof move.from !== "string" || typeof move.to !== "string" ||
        !squarePattern.test(move.from) || !squarePattern.test(move.to) ||
        (move.promotion !== undefined && (typeof move.promotion !== "string" ||
          !promotionPattern.test(move.promotion))) || game.isGameOver()) return null;
      if (!game.move({ from: move.from, to: move.to,
        ...(move.promotion ? { promotion: move.promotion } : {}) })) return null;
    }
    if (game.fen() !== record.fen || game.isGameOver()) return null;
    return { game, playerColor: record.playerColor, botId: record.botId };
  } catch {
    // Old, invalid or unavailable storage must not prevent a fresh game.
    return null;
  }
}

export function clearSavedGame(key, storage) {
  try {
    (storage ?? globalThis.localStorage).removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function saveUnfinishedGame(key, game, metadata, storage) {
  try {
    const { mode, playerColor = "w", botId = null } = metadata;
    if (!validMetadata(mode, playerColor, botId)) return false;
    const target = storage ?? globalThis.localStorage;
    const moves = game.history({ verbose: true }).map(({ from, to, promotion }) => ({
      from, to, ...(promotion ? { promotion } : {}),
    }));
    if (game.isGameOver() || (mode === "local" && moves.length === 0)) {
      return clearSavedGame(key, target);
    }
    if (moves.length > MAX_PLIES) return false;
    target.setItem(key, JSON.stringify({
      version: VERSION, mode, playerColor, botId, moves, fen: game.fen(),
    }));
    return true;
  } catch {
    return false;
  }
}

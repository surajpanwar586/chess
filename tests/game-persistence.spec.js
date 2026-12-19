import { test, expect } from "@playwright/test";
import { Chess } from "chess.js";
import {
  gameStorageKey, readSavedGame, saveUnfinishedGame, clearSavedGame,
} from "../src/utils/gamePersistence";

function memoryStorage() {
  const items = new Map();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
    removeItem: (key) => items.delete(key),
  };
}
const localKey = gameStorageKey(null, "local");
const computerKey = gameStorageKey(null, "computer");
const local = { mode: "local" };
const computer = { mode: "computer", playerColor: "b", botId: "test-bot" };
function play(...moves) {
  const game = new Chess();
  moves.forEach((move) => game.move(move));
  return game;
}

test("restores position, capture history and undo", () => {
  const storage = memoryStorage();
  const game = play("e4", "d5", "exd5", "Nf6");
  expect(saveUnfinishedGame(localKey, game, local, storage)).toBe(true);
  const restored = readSavedGame(localKey, "local", storage).game;
  expect(restored.fen()).toBe(game.fen());
  expect(restored.history()).toEqual(game.history());
  expect(restored.history({ verbose: true })[2].captured).toBe("p");
  restored.undo(); game.undo();
  expect(restored.fen()).toBe(game.fen());
});

test("restores castling and en passant correctly", () => {
  const storage = memoryStorage();
  const game = play("e4", "a6", "e5", "d5");
  saveUnfinishedGame(localKey, game, local, storage);
  const restored = readSavedGame(localKey, "local", storage).game;
  expect(restored.move("exd6").captured).toBe("p");
  const castle = play("e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6");
  saveUnfinishedGame(localKey, castle, local, storage);
  expect(readSavedGame(localKey, "local", storage).game.move("O-O").san).toBe("O-O");
});

test("restores a completed pawn promotion and captured rook", () => {
  const storage = memoryStorage();
  const game = play("a4", "h5", "a5", "h4", "a6", "h3", "axb7", "hxg2", "bxa8=Q");
  expect(saveUnfinishedGame(localKey, game, local, storage)).toBe(true);
  const restored = readSavedGame(localKey, "local", storage).game;
  expect(restored.fen()).toBe(game.fen());
  expect(restored.get("a8")).toMatchObject({ type: "q", color: "w" });
  expect(restored.history({ verbose: true }).at(-1).promotion).toBe("q");
  restored.undo();
  expect(restored.get("b7")).toMatchObject({ type: "p", color: "w" });
  expect(restored.get("a8")).toMatchObject({ type: "r", color: "b" });
});

test("restores repetition history instead of only FEN", () => {
  const storage = memoryStorage();
  const game = play("Nf3", "Nf6", "Ng1", "Ng8", "Nf3", "Nf6", "Ng1");
  saveUnfinishedGame(localKey, game, local, storage);
  const restored = readSavedGame(localKey, "local", storage).game;
  restored.move("Ng8");
  expect(restored.isThreefoldRepetition()).toBe(true);
});

test("restores the selected computer opponent and actual player colour", () => {
  const storage = memoryStorage();
  expect(saveUnfinishedGame(computerKey, play("e4"), computer, storage)).toBe(true);
  const saved = readSavedGame(computerKey, "computer", storage);
  expect(saved.playerColor).toBe("b");
  expect(saved.botId).toBe("test-bot");
  expect(saved.game.history()).toEqual(["e4"]);
  expect(saved.game.turn()).toBe("b");
});

test("keeps guest, accounts and game modes independent", () => {
  const storage = memoryStorage();
  const a = gameStorageKey("account-a", "local");
  const b = gameStorageKey("account-b", "local");
  saveUnfinishedGame(localKey, play("e4"), local, storage);
  saveUnfinishedGame(a, play("d4"), local, storage);
  saveUnfinishedGame(b, play("c4"), local, storage);
  saveUnfinishedGame(computerKey, play("Nf3"), computer, storage);
  expect(readSavedGame(localKey, "local", storage).game.history()).toEqual(["e4"]);
  expect(readSavedGame(a, "local", storage).game.history()).toEqual(["d4"]);
  expect(readSavedGame(b, "local", storage).game.history()).toEqual(["c4"]);
  expect(readSavedGame(computerKey, "computer", storage).game.history()).toEqual(["Nf3"]);
  clearSavedGame(a, storage);
  expect(readSavedGame(a, "local", storage)).toBeNull();
  expect(readSavedGame(b, "local", storage)).not.toBeNull();
});

test("restart clears local history and replaces computer history with fresh setup", () => {
  const storage = memoryStorage();
  saveUnfinishedGame(localKey, play("e4"), local, storage);
  saveUnfinishedGame(localKey, new Chess(), local, storage);
  expect(readSavedGame(localKey, "local", storage)).toBeNull();
  saveUnfinishedGame(computerKey, play("e4"), computer, storage);
  saveUnfinishedGame(computerKey, new Chess(), computer, storage);
  expect(readSavedGame(computerKey, "computer", storage).game.history()).toEqual([]);
});

test("finished games are removed", () => {
  const storage = memoryStorage();
  saveUnfinishedGame(localKey, play("f3"), local, storage);
  const mate = play("f3", "e5", "g4", "Qh4#");
  expect(mate.isCheckmate()).toBe(true);
  expect(saveUnfinishedGame(localKey, mate, local, storage)).toBe(true);
  expect(readSavedGame(localKey, "local", storage)).toBeNull();
});

test("corrupt, illegal, mismatched and unknown-version records are ignored", () => {
  const storage = memoryStorage();
  storage.setItem(localKey, "{broken");
  expect(readSavedGame(localKey, "local", storage)).toBeNull();
  saveUnfinishedGame(localKey, play("e4"), local, storage);
  const record = JSON.parse(storage.getItem(localKey));
  for (const change of [
    { version: 999 }, { mode: "computer" }, { fen: new Chess().fen() },
    { moves: [{ from: "e2", to: "e5" }] }, { moves: null },
  ]) {
    storage.setItem(localKey, JSON.stringify({ ...record, ...change }));
    expect(readSavedGame(localKey, "local", storage)).toBeNull();
  }
});

test("storage failure does not crash gameplay", () => {
  const storage = {
    getItem() { throw new Error("denied"); },
    setItem() { throw new Error("quota"); },
    removeItem() { throw new Error("denied"); },
  };
  expect(readSavedGame(localKey, "local", storage)).toBeNull();
  expect(saveUnfinishedGame(localKey, play("e4"), local, storage)).toBe(false);
  expect(clearSavedGame(localKey, storage)).toBe(false);
});

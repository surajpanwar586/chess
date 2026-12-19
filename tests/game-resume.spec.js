import { test, expect } from "@playwright/test";
import { Chess } from "chess.js";
import { bots } from "../src/utils/bots";
import { gameStorageKey, saveUnfinishedGame } from "../src/utils/gamePersistence";

test.use({ storageState: { cookies: [], origins: [] } });

async function seed(page, mode, moves, metadata = {}) {
  const game = new Chess();
  moves.forEach((move) => game.move(move));
  let value;
  const key = gameStorageKey(null, mode);
  const storage = { setItem: (_, v) => { value = v; } };
  expect(saveUnfinishedGame(key, game, { mode, ...metadata }, storage)).toBe(true);
  await page.evaluate(({ key, value }) => localStorage.setItem(key, value), { key, value });
  await page.reload();
  return key;
}

test("local game restores, undo persists, and restart clears saved moves", async ({ page }) => {
  await page.goto("/play");
  await expect(page.locator(".game-status")).toContainText("White to move");
  const key = await seed(page, "local", ["e4", "e5", "Nf3"]);
  await expect(page.locator(".game-status")).toContainText("Black to move");
  await page.getByRole("button", { name: /Undo$/, exact: false }).first().click();
  await expect(page.locator(".game-status")).toContainText("White to move");
  await page.reload();
  await expect(page.locator(".game-status")).toContainText("White to move");
  expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)).moves.length, key)).toBe(2);
  await page.getByRole("button", { name: "Restart", exact: true }).click();
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBeNull();
  await expect(page.getByRole("button", { name: /Undo$/, exact: false }).first()).toBeDisabled();
});

test("computer game restores opponent and colour, and change opponent clears it", async ({ page }) => {
  await page.goto("/play/computer");
  await expect(page.getByRole("button", { name: "Start Game", exact: true })).toBeVisible();
  const bot = bots[0];
  const key = await seed(page, "computer", ["e4"], { playerColor: "b", botId: bot.id });
  await expect(page.locator(".computer-game-header")).toContainText("You: Black");
  await expect(page.locator(".computer-game-header")).toContainText(bot.name);
  await expect(page.locator(".game-status")).toContainText("Black to move");
  await page.getByRole("button", { name: "Change Opponent / Colour" }).click();
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBeNull();
  await page.reload();
  await expect(page.getByRole("button", { name: "Start Game", exact: true })).toBeVisible();
});

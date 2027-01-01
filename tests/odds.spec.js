import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { Chess } from "chess.js";

const button = (page, name) => page.getByRole("button", { name, exact: true });
const piece = (page, square) => page.locator('[data-square="' + square + '"] img');

test("Odds Chess opens from Play and starts without the selected queen on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/play");
  await page.getByRole("link", { name: /Odds Chess/ }).click();
  const start = button(page, "Start odds game");
  await expect(start).toBeDisabled();
  await expect(page.locator(".odds-pieces button")).toHaveCount(15);
  await expect(page.getByRole("button", { name: /King/ })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await button(page, "Queen d8").click();
  await start.click();
  await expect(piece(page, "e8")).toBeVisible();
  await expect(piece(page, "d8")).toHaveCount(0);
  await expect(piece(page, "d1")).toBeVisible();
  await button(page, "Change odds").click();
  await button(page, "Queen d8").click();
  await expect(start).toBeDisabled();
});

test("Odds Chess preserves regular saves, restart, PGN and remaining castling rights", async ({ page }) => {
  await page.goto("/play/odds");
  const key = "chess-game:v1:guest:local";
  await page.evaluate(k => localStorage.setItem(k, "untouched"), key);
  await button(page, "Queen d8").click();
  await page.getByLabel("Stronger side").selectOption("w");
  await expect(button(page, "Start odds game")).toBeDisabled();
  await button(page, "Rook a1").click();
  await button(page, "Knight g1").click();
  await button(page, "Start odds game").click();
  await expect(piece(page, "d8")).toBeVisible();
  await expect(piece(page, "a1")).toHaveCount(0);
  await expect(piece(page, "g1")).toHaveCount(0);
  for (const square of ["e2", "e4"]) await page.locator('[data-square="' + square + '"]').click();
  await expect(page.locator(".history-move")).toHaveText("e4");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /PGN/ }).click();
  const game = new Chess();
  game.loadPgn(await readFile(await (await download).path(), "utf8"));
  expect(game.history()).toEqual(["e4"]);
  expect(game.getHeaders().FEN).toContain("1NBQKB1R w Kkq - 0 1");
  await button(page, "Restart").click();
  await expect(piece(page, "e2")).toBeVisible();
  await expect(piece(page, "a1")).toHaveCount(0);
  await expect(piece(page, "g1")).toHaveCount(0);
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe("untouched");
});

test("Odds Chess supports eight bots and Stockfish can start as White without a rook", async ({ page }) => {
  await page.goto("/play/odds");
  const key = "chess-game:v1:guest:computer";
  await page.evaluate(k => localStorage.setItem(k, "untouched"), key);
  const opponent = page.getByRole("combobox", { name: "Opponent", exact: true });
  await expect(opponent.locator("option")).toHaveCount(9);
  await opponent.selectOption("beginner");
  await page.getByLabel("Your colour").selectOption("b");
  await page.getByLabel("Stronger side").selectOption("w");
  await button(page, "Rook h1").click();
  await button(page, "Start odds game").click();
  await expect(page.locator(".history-move")).toHaveCount(1, { timeout: 40000 });
  await expect(page.locator(".game-status")).toContainText("Black to move");
  await expect(piece(page, "h1")).toHaveCount(0);
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe("untouched");
});

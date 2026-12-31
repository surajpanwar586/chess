import { test, expect } from "@playwright/test";
import { Chess } from "chess.js";
import { coachWarning } from "../src/utils/coach.js";
import { bots } from "../src/utils/bots.js";
import { choosePracticeMove } from "../src/utils/practiceMoves.js";

test("coach catches a discovered attack, a queen for a pawn and mate but permits a queen trade", () => {
  const game = new Chess();
  game.loadPgn("1. e4 e5 2. Qh5 Nc6");
  expect(coachWarning(game.fen(), "Qxe5+").reply.san).toBe("Nxe5");
  const exposed = "3r3k/8/8/8/8/8/3B4/3Q2K1 w - - 0 1";
  expect(coachWarning(exposed, "Be3").reply.captured).toBe("q");
  expect(coachWarning(exposed, "Bc3+")).toBeNull();
  expect(coachWarning("3qk3/8/8/8/8/8/8/3QK3 w - - 0 1", "Qxd8+")).toBeNull();
  game.reset();
  game.move("f3");
  game.move("e5");
  expect(coachWarning(game.fen(), "g4").mate).toBe(true);
});

test("18 opponents include distinct knight, pawn, centre and checking preferences", () => {
  expect(new Set(bots.map(bot => bot.id)).size).toBe(18);
  const board = new Chess();
  expect(choosePracticeMove(board, "tara").piece).toBe("n");
  expect(choosePracticeMove(board, "golu").piece).toBe("p");
  expect(choosePracticeMove(board, "meera").to).toMatch(/^[de]4$/);
  board.loadPgn("1. e4 e5 2. Nf3 d6");
  expect(choosePracticeMove(board, "veer").san).toContain("+");
});

test("expanded picker starts a new bot and resumes it after reload", async ({ page }) => {
  await page.goto("/play/computer");
  await page.getByRole("button", { name: /More bots/ }).click();
  await expect(page.locator(".bot-card .bot-avatar")).toHaveCount(18);
  await page.locator(".bot-card").filter({ hasText: "Tara" }).click();
  await page.getByRole("button", { name: "Start Game" }).click();
  await expect(page.locator(".computer-game-header")).toContainText("Tara");
  await page.reload();
  await expect(page.locator(".computer-game-header")).toContainText("Tara");
});

test("queen warning supports cancel, hint and explicit override without a premature move", async ({ page }) => {
  await page.goto("/analysis");
  await page.locator("#study-input").fill("1. e4 e5 2. Qh5 Nc6");
  const click = name => page.getByRole("button", { name, exact: true }).click();
  await click("Load");
  await click("Play White");
  await page.getByLabel("Coach mode").check();
  async function blunder() {
    for (const square of ["h5", "e5"]) await page.locator('[data-square="' + square + '"]').click();
    await expect(page.getByRole("dialog")).toContainText("queen on e5");
    await expect(page.locator(".history-move")).toHaveCount(0);
  }
  await blunder();
  await click("Try another move");
  await blunder();
  await click("Show a hint");
  await expect(page.locator(".hint-message")).toContainText("Suggested move", { timeout: 30000 });
  await blunder();
  await click("Play anyway");
  await expect(page.locator(".history-move").first()).toHaveText("Qxe5+");
});

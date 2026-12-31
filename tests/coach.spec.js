import { test, expect } from "@playwright/test";
import { Chess } from "chess.js";
import { coachWarning } from "../src/utils/coach.js";
import { bots, savedOpponent } from "../src/utils/bots.js";
import { choosePracticeMove, practiceSearch, recordVariation } from "../src/utils/practiceMoves.js";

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

test("picker starts a rated opponent and resumes it after reload", async ({ page }) => {
  await page.goto("/play/computer");
  await expect(page.locator(".bot-card .bot-avatar")).toHaveCount(8);
  await page.locator(".bot-card").filter({ hasText: "Intermediate" }).click();
  await page.getByRole("button", { name: "Start Game" }).click();
  await expect(page.locator(".computer-game-header")).toContainText("Intermediate");
  await page.reload();
  await expect(page.locator(".computer-game-header")).toContainText("Intermediate");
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

test("rating levels use Stockfish candidates, native Elo and unlimited strength", () => {
  expect(new Set(bots.map(b => b.id)).size).toBe(8);
  expect(savedOpponent("nira").name).toBe("Intermediate");
  expect(savedOpponent("master").strength).toBe("Maximum");
  expect(savedOpponent("unknown")).toBeUndefined();
  const variations = { depth: 0, moves: new Map() };
  recordVariation(variations, "info depth 1 seldepth 1 multipv 1 score cp 15 pv g1f3");
  recordVariation(variations, "info depth 2 seldepth 2 multipv 1 score cp 30 pv e2e4 e7e5");
  recordVariation(variations, "info depth 2 seldepth 2 multipv 2 score cp 10 pv d2d4 d7d5");
  expect(choosePracticeMove(practiceSearch(400), variations, "e2e4", () => 0)).toBe("d2d4");
  expect(choosePracticeMove(practiceSearch(1200), variations, "e2e4", () => 0.7)).toBe("e2e4");
  for (const [index, bot] of bots.entries()) {
    expect(bot.level).toBe(index + 1);
    const search = practiceSearch(bot.rating);
    if (index) expect(bot.rating).toBeGreaterThan(bots[index - 1].rating);
    if (bot.rating < 1320) expect(search.lines).toBeGreaterThan(1);
    else expect(search.elo).toBe(bot.rating === 3200 ? null : bot.rating);
  }
});

test("installed Stockfish returns ranked beginner moves and plays rated and maximum turns", async ({page}) => {
  await page.goto("/play/computer");
  const results = await page.evaluate(async () => {
    const { StockfishEngine } = await import("/src/utils/stockfishEngine.js");
    const { practiceSearch, recordVariation } = await import("/src/utils/practiceMoves.js");
    const results = [];
    for (const rating of [400, 800, 1200, 1600, 2000, 2400, 2800, 3200]) {
      const engine = new StockfishEngine();
      const lines = { depth: 0, moves: new Map() };
      const move = await new Promise((resolve, reject) => {
        engine.subscribe(message => {
          if (message === "readyok") engine.playOpponent("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", practiceSearch(rating));
          if (message.includes("Unknown command")) reject(new Error(message));
          recordVariation(lines, message);
          if (message.startsWith("bestmove")) resolve(message.split(" ")[1]);
        });
      });
      results.push({ move, count: lines.moves.size });
      engine.destroy();
    }
    return results;
  });
  expect(results.slice(0, 3).map(result => result.count)).toEqual([14, 9, 4]);
  for (const { move } of results) expect(new Chess().move(move)).toBeTruthy();
});

import { test, expect } from "@playwright/test";
import { startPosition, capture, targets, soloLevels } from "../src/utils/soloChess.js";

const click = (page, name) => page.getByRole("button", { name, exact: true }).click();
const cell = (page, square) => page.locator('[data-cell="' + square + '"]');
test.beforeEach(async ({ page }) => {
  await page.route("**/src/utils/supabase.js*", async route => {
    const source = await (await route.fetch()).text();
    await route.fulfill({ contentType: "application/javascript",
      body: source.replace(/const supabaseUrl = [^;]+;/, 'const supabaseUrl = "http://127.0.0.1:59998";') });
  });
  await page.route("http://127.0.0.1:59998/**", route => route.fulfill({ json: [] }));
});
const solve = async page => {
  for (const square of ["c6", "c5", "c5", "g5"]) await cell(page, square).click();
};

test("all twelve solo positions have a capture sequence to one piece", () => {
  function solvable(board) {
    const pieces = Object.keys(board);
    return pieces.length === 1 || pieces.some(from =>
      targets(board, from).some(to => solvable(capture(board, from, to))));
  }
  expect(new Set(soloLevels).size).toBe(12);
  for (const line of soloLevels) expect(solvable(startPosition(line)), line).toBe(true);
});

test("blockers, pawn direction, king safety and two captures per piece", () => {
  const board = startPosition("Ra1 Pa3 Ba5 Kb1 Nb4 Qb2");
  expect(targets(board, "a1")).toEqual(["a3"]);
  expect(targets(board, "a3")).toEqual(["b4"]);
  expect(capture(board, "a1", "a2")).toBeNull();
  const twice = capture(capture(board, "a1", "a3"), "a3", "a5");
  expect(twice.a5.used).toBe(2);
  expect(capture({ ...twice, a6: board.b4 }, "a5", "a6")).toBeNull();
  expect(board.a1.used).toBe(0);
});

test("vision flips, scores correct taps only, expires and retains best across rounds", async ({ page }) => {
  await page.goto("/puzzles");
  await click(page, "Vision");
  await click(page, "White side ⇅");
  await expect(page.locator("[data-cell]").first()).toHaveAttribute("data-cell", "h1");
  await page.clock.install();
  await click(page, "Start");
  const prompt = page.locator(".trainer output");
  const first = await prompt.innerText();
  await cell(page, first === "a1" ? "b1" : "a1").click();
  await expect(prompt).toHaveText(first);
  await cell(page, first).click();
  await expect(prompt).not.toHaveText(first);
  await page.clock.fastForward(31000);
  await expect(cell(page, first)).toBeDisabled();
  await expect(page.getByText("Best 1 · Last 1")).toBeVisible();
  await click(page, "Play again");
  await page.clock.fastForward(31000);
  await page.reload();
  await click(page, "Vision");
  await expect(page.getByText("Best 1 · Last 0")).toBeVisible();
});

test("solo undo, restart, replay, next puzzle and persistent unique score", async ({ page }) => {
  await page.goto("/puzzles");
  await click(page, "Solo chess");
  await solve(page);
  await click(page, "Undo");
  await expect(page.locator(".trainer-board img")).toHaveCount(2);
  await click(page, "Restart");
  await solve(page);
  await click(page, "Next puzzle");
  await expect(page.locator(".trainer select")).toHaveValue("1");
  await page.reload();
  await click(page, "Solo chess");
  await expect(page.getByText("Solved 1/12")).toBeVisible();
});

test("account scores stay separate from guest scores", async ({ page }) => {
  const id = "11111111-1111-4111-8111-111111111111";
  await page.addInitScript(userId => {
    localStorage.setItem("sb-127-auth-token", JSON.stringify({
      user: { id: userId, user_metadata: {}, email: "test@example.invalid" },
      access_token: "fake", refresh_token: "fake", expires_at: 4102444800,
    }));
    localStorage.setItem("chess.training.v1:guest", JSON.stringify({ best: 19 }));
  }, id);
  await page.goto("/puzzles");
  await click(page, "Vision");
  await expect(page.getByText("Best 0 · Last —")).toBeVisible();
  await click(page, "Solo chess");
  await solve(page);
  const scores = await page.evaluate(userId => ["guest", userId].map(key =>
    JSON.parse(localStorage.getItem("chess.training.v1:" + key))), id);
  expect(scores[0]).toEqual({ best: 19 });
  expect(scores[1].solved).toEqual([soloLevels[0]]);
});

test("narrow Hindi layout and unavailable score storage", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.addInitScript(() => {
    localStorage.setItem("chess-language", "hi");
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith("chess.training.")) throw new Error("blocked");
      return write.call(this, key, value);
    };
  });
  await page.goto("/puzzles");
  await click(page, "एकल शतरंज");
  await solve(page);
  await expect(page.getByText("स्कोर सहेजा नहीं जा सका।")).toBeVisible();
  await click(page, "दृष्टि अभ्यास");
  await click(page, "शुरू करें");
  await expect(page.locator(".trainer output")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

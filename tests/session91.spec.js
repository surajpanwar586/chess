import { test, expect } from "@playwright/test";
import { Chess } from "chess.js";
import { explainMove } from "../src/utils/explainMove.js";

test("explanations cover exposed pieces, mate and fair trades", () => {
  const board = new Chess("3r3k/8/8/8/8/8/3B4/3Q2K1 w - - 0 1");
  expect(explainMove(board.move("Be3"))).toContain("queen on d1 is hanging");
  board.reset();
  board.move("f3");
  board.move("e5");
  expect(explainMove(board.move("g4"))).toContain("Qh4#");
  const trade = new Chess("3qk3/8/8/8/8/8/8/3QK3 w - - 0 1");
  expect(explainMove(trade.move("Qxd8+"))).toBeNull();
});

test("a recommended knight fork must check and attack a major piece", () => {
  const game = new Chess("r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1");
  const move = game.move("Kf1");
  expect(explainMove(move, "b5c7")).toContain("Nc7+ checks the king and attacks the rook on a8");
  expect(explainMove(move, "b5d4")).toBeNull();
});

test("Analysis explains the selected move and clears the note after navigation", async ({ page }) => {
  await page.goto("/analysis");
  await page.locator("#study-input").fill("1. e4 e5 2. Qh5 Nc6 3. Qxe5+");
  const click = name => page.getByRole("button", { name, exact: true }).click();
  await click("Load");
  const note = page.getByRole("complementary", { name: "Move explanation" });
  await expect(note).toContainText("queen on e5 is hanging");
  await expect(note).toContainText("Nxe5");
  await click("First");
  await expect(note).toHaveCount(0);
  await click("Last");
  await expect(note).toContainText("Nxe5");
});

for (const width of [375, 1280]) {
  test("only the chosen settings gallery opens at width " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/play");
    const button = name => page.getByRole("button", { name, exact: true });
    const main = button("Board Settings");
    const board = button("Board Theme");
    const piece = button("Piece Design");
    const boards = page.locator(".theme-option:visible");
    const pieces = page.locator(".piece-theme-option:visible");
    await expect(main).toHaveAttribute("aria-expanded", "false");
    await expect(board).toBeHidden();
    await main.click();
    await expect(board).toBeVisible();
    await expect(piece).toBeVisible();
    await expect(boards).toHaveCount(0);
    await expect(pieces).toHaveCount(0);
    await piece.click();
    await expect(pieces).toHaveCount(6);
    await expect(boards).toHaveCount(0);
    await button("Merida").click();
    await board.click();
    await expect(boards).toHaveCount(6);
    await expect(pieces).toHaveCount(0);
    await button("Gold").click();
    await expect(button("Gold")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator('[data-square="e2"] img')).toHaveAttribute("src", /merida/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await main.click();
    await main.click();
    await expect(boards).toHaveCount(0);
    await expect(pieces).toHaveCount(0);
  });
}

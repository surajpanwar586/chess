import { test, expect } from "@playwright/test";
import { parseFen, setupPosition, parseUci } from "../public/variants/engine.js";

for (const [mode, fen, uci, winner] of [
  ["kingofthehill", "4k3/8/8/8/8/4K3/8/8", "e3d4", "white"],
  ["3check", "4k3/8/8/8/8/8/8/R3K3 w - - 1+3 0 1", "a1a8", "white"],
  ["atomic", "4k3/3p4/8/8/8/8/8/3RK3", "d1d7", "white"],
  ["crazyhouse", "7k/8/5K2/8/8/8/8/8[Q]", "Q@g7", "white"],
  ["antichess", "8/8/8/8/8/8/r7/R7", "a1a2", "black"],
  ["horde", "3rk3/8/8/8/3P4/8/8/8 b - - 0 1", "d8d4", "black"],
]) {
  test(mode + " winning move", () => {
    const pos = setupPosition(mode, parseFen(fen).unwrap()).unwrap();
    expect(pos.outcome()).toBeUndefined();
    if (mode === "antichess") expect(pos.isLegal(parseUci("a1b1"))).toBe(false);
    const move = parseUci(uci);
    expect(pos.isLegal(move)).toBe(true);
    pos.play(move);
    expect(pos.outcome()?.winner).toBe(winner);
  });
}

const square = (page, name) => page.locator('[data-square="' + name + '"]');
test("Variants keeps the whole board and controls visible and groups move pairs", async ({page})=>{
  await page.goto("/variants/index.html");
  for (const [width,height] of [[1496,700],[1366,640],[1024,768],[390,844],[320,568]]) {
    await page.setViewportSize({width,height});
    const board = await page.locator("#board").boundingBox();
    const controls = await page.locator("#restart").boundingBox();
    expect(Math.abs(board.width-board.height)).toBeLessThan(1);
    expect(controls.y+controls.height).toBeLessThanOrEqual(height-10);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await play(page,"e2e4 e7e5 g1f3");
  await expect(page.locator("#moves div")).toHaveCount(2);
  await expect(page.locator("#moves div").first().locator("span")).toHaveText(["1.","e4","e5"]);
  expect(await page.evaluate(()=>window.scrollY)).toBe(0);
});
async function play(page, line) {
  for (const move of line.split(" ")) {
    await square(page, move.slice(0,2)).click();
    await square(page, move.slice(2)).click();
  }
}

test("Play opens seven variants on a small phone and moves keep the board in place", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/play");
  await page.getByRole("link", { name: /Variants/ }).click();
  await expect(page.locator("#variant option")).toHaveCount(7);
  await expect(page.locator("img")).toHaveCount(32);
  expect(await page.locator("img").first().evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  const before = await page.locator("#board").boundingBox();
  expect(before.y + before.height).toBeLessThan(568);
  await play(page, "e2e4 a7a6 e1e2 a6a5 e2e3 b7b6 e3d4");
  await expect(page.locator("#status")).toHaveText("White wins");
  expect(await page.locator("#board").boundingBox()).toEqual(before);
  await page.locator("#undo").click();
  await expect(page.locator("#status")).toHaveText("White to move");
  await page.locator("#flip").click();
  await expect(page.locator("#board button").first()).toHaveAttribute("data-square","h1");
});

test("Crazyhouse capture, reserve drop and undo", async ({ page }) => {
  await page.goto("/variants/index.html");
  await page.selectOption("#variant", "crazyhouse");
  await play(page, "e2e4 d7d5 e4d5 g8f6");
  await page.locator("#pocket button").click();
  await square(page,"e4").click();
  await expect(square(page,"e4")).toHaveAccessibleName("e4 white pawn");
  await page.locator("#undo").click();
  await expect(page.locator("#pocket button")).toHaveText("Pawn × 1");
});

test("No Castling blocks a cleared castle and allows checkmate", async ({ page }) => {
  await page.goto("/variants/index.html");
  await page.selectOption("#variant", "chess");
  await play(page, "e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 e1g1");
  await expect(square(page,"e1")).toHaveAccessibleName("e1 white king");
  await page.locator("#restart").click();
  await play(page,"f2f3 e7e5 g2g4 d8h4");
  await expect(page.locator("#status")).toHaveText("Black wins");
});

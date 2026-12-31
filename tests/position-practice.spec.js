import { test, expect } from "@playwright/test";
import { Chess } from "chess.js";
import { readFileSync } from "node:fs";

const click = (page, name) => page.getByRole("button", { name, exact: true }).click();
const square = (page, name) => page.locator('[data-square="' + name + '"]');
async function load(page, text) {
  await page.locator("#study-input").fill(text);
  await click(page, "Load");
}
test.beforeEach(async ({ page }) => {
  await page.goto("/analysis");
  await expect(page.locator("#study-input")).toBeVisible();
});

test("black starts at move 19, restart and resign preserve the computer save", async ({ page }) => {
  const key = "chess-game:v1:guest:computer";
  await page.evaluate(k => localStorage.setItem(k, "untouched"), key);
  const fen = "4k3/7p/8/8/8/8/P7/4K3 b - - 0 19";
  await load(page, fen);
  await page.getByLabel("Practice opponent").selectOption("beginner");
  await click(page, "Play Black");
  await square(page, "h7").click();
  await square(page, "h5").click();
  const rows = page.locator(".move-history tbody tr");
  await expect(rows.first().locator("td")).toHaveText(["19.", "", "h5"]);
  await expect(rows).toHaveCount(2);
  await click(page, "Restart");
  await expect(rows).toHaveCount(0);
  await expect(square(page, "h7").locator("img")).toHaveCount(1);
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: /Resign/ }).click();
  await expect(page.locator(".game-status")).toContainText(/resign|wins/i);
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe("untouched");
});

test("Stockfish plays first from a selected PGN ply and the study survives", async ({ page }) => {
  await load(page, "1. e4 e5 2. Nf3 Nc6");
  await click(page, "Previous");
  const game = new Chess();
  game.loadPgn("1. e4 e5 2. Nf3");
  await expect(page.locator(".study-panel code")).toHaveText(game.fen());
  await page.getByLabel("Practice opponent").selectOption("advanced");
  await click(page, "Play White");
  const response = page.locator(".history-move");
  await expect(response).toHaveCount(1, { timeout: 35000 });
  expect(game.moves()).toContain(await response.innerText());
  await click(page, "Return to analysis");
  await expect(page.locator(".study-panel code")).toHaveText(game.fen());
  await expect(page.locator(".study-moves button")).toHaveCount(4);
});

test("both classics support move selection and exclude checkmate starts", async ({ page }) => {
  for (const index of ["0", "1"]) {
    await page.getByLabel("Choose a classic game").selectOption(index);
    await click(page, "Last");
    await expect(page.getByText("Choose an earlier move to practice.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Play White" })).toHaveCount(0);
    await click(page, "Previous");
    await click(page, "Play White");
    await expect(page.locator(".chess-game-layout")).toBeVisible();
    await click(page, "Return to analysis");
  }
});

test("choose any listed opening without typing and practice the displayed position", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  const book = JSON.parse(readFileSync("public/openings.json", "utf8")).positions;
  const picker = page.getByLabel("Choose an opening", { exact: true });
  const choices = await picker.locator("option:enabled").allTextContents();
  expect(choices).toHaveLength(28);
  for (const label of choices) {
    const [name, eco] = label.split(" · ");
    await picker.selectOption(name);
    await expect(picker).toHaveValue(name);
    const fen = await page.locator(".study-panel code").innerText();
    expect(book[fen.split(" ", 4).join(" ")], name).toEqual([eco, name]);
  }
  await picker.selectOption("Italian Game");
  await expect(page.locator(".study-moves button")).toHaveCount(5);
  await click(page, "Previous");
  await click(page, "Next");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await click(page, "Play Black");
  await expect(square(page, "c4").locator("img")).toHaveCount(1);
  await click(page, "Return to analysis");
  await expect(picker).toHaveValue("Italian Game");
  await page.getByLabel("Choose a classic game").selectOption("0");
  await expect(picker).toHaveValue("");
});

test("opening search and position editor work at phone width", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.getByRole("searchbox", { name: "Search openings by name or ECO" }).fill("Sicilian Defense");
  await click(page, "B20 · Sicilian Defense");
  const game = new Chess();
  game.loadPgn("1. e4 c5");
  await expect(page.locator(".study-panel code")).toHaveText(game.fen().replace(/ 2$/, " 1"));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await click(page, "Edit position");
  await click(page, "Erase");
  await click(page, "a7 Black pawn");
  await click(page, "Apply position");
  await click(page, "Play White");
  await expect(square(page, "a7").locator("img")).toHaveCount(0);
  await expect(square(page, "c5").locator("img")).toHaveCount(1);
});

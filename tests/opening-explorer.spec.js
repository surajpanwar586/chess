import { test, expect } from "@playwright/test";
import { Chess } from "chess.js";
import { readFileSync } from "node:fs";
import { addRecord, moveStats, parseRecord, positionKey } from "../src/utils/explorer.js";

const initial = new Chess().fen();
const button = (page, name) => page.getByRole("button", { name, exact: true });
const explorer = page => page.getByRole("region", { name: "Opening explorer" });
const row = (page, move) => explorer(page).getByRole("button", { name: new RegExp("^" + move + ",") });

test("master index has verified starting totals and consistent result percentages", () => {
  const index = JSON.parse(readFileSync("public/master-explorer.json", "utf8"));
  const rows = moveStats(index, initial);
  expect(rows.reduce((sum, r) => sum + r.total, 0)).toBe(159);
  expect(rows[0]).toEqual({ san: "e4", counts: [76, 9, 14], total: 99, percentages: [77, 9, 14] });
  const bad = Object.keys(index).filter(key => moveStats(index, key).some(r =>
    r.total <= 0 || r.percentages.reduce((sum, n) => sum + n, 0) !== 100));
  expect(bad).toEqual([]);
});

test("transpositions merge, repetition counts once, turn and rights stay distinct", () => {
  const index = {};
  for (const pgn of ["1. Nf3 d5 2. g3 Nf6", "1. g3 d5 2. Nf3 Nf6", "1. Nf3 Nf6 2. Ng1 Ng8 3. e4"]) {
    addRecord(index, parseRecord({ pgn, result: "1-0" }), "1-0");
  }
  const game = new Chess();
  game.loadPgn("1. g3 d5 2. Nf3");
  expect(moveStats(index, game.fen())[0].total).toBe(2);
  expect(moveStats(index, initial).map(r => r.san)).toEqual(["Nf3", "g3"]);
  expect(positionKey(initial)).toBe(positionKey(initial.replace("0 1", "4 3")));
  expect(moveStats(index, initial.replace(" w ", " b "))).toEqual([]);
  expect(moveStats(index, initial.replace("KQkq", "-"))).toEqual([]);
  expect(parseRecord({ pgn: "1. e4", result: "1-0", move_number: 2 })).toBeNull();
});

test("guest can follow master moves, branch and restore an imported game at phone width", async ({page}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/analysis");
  await expect(row(page, "e4")).toHaveAccessibleName("e4, 99 Games, White wins 77%, Draw 9%, Black wins 14%");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await row(page, "e4").click();
  await expect(row(page, "c5")).toBeVisible();
  await page.locator("#study-input").fill("1. e4 e5 2. Nf3");
  await button(page, "Load").click();
  await button(page, "First").click();
  await row(page, "d4").click();
  await expect(page.locator(".study-moves button")).toHaveCount(1);
  await button(page, "Return to study").click();
  await expect(page.locator(".study-moves button")).toHaveCount(3);
  await expect(page.locator(".study-panel code")).toHaveText(initial);
  await button(page, "My games").click();
  await expect(explorer(page)).toContainText("Sign in to explore");
});

test("account filter, retry, personal records and source switching", async ({page}) => {
  const id = "11111111-1111-4111-8111-111111111111";
  await page.route("**/src/utils/supabase.js*", async route => {
    const source = await (await route.fetch()).text();
    await route.fulfill({ contentType:"application/javascript",
      body:source.replace(/const supabaseUrl = [^;]+;/, 'const supabaseUrl = "http://127.0.0.1:59998";') });
  });
  await page.addInitScript(userId => {
    localStorage.setItem("sb-127-auth-token", JSON.stringify({
      user:{id:userId,user_metadata:{},email:"player@example.invalid"},
      access_token:"fake",refresh_token:"fake",expires_at:4102444800,
    }));
  }, id);
  let calls = 0;
  await page.route("http://127.0.0.1:59998/**", route => {
    const url = new URL(route.request().url());
    if (url.pathname !== "/rest/v1/games") return route.fulfill({json:[]});
    expect(url.searchParams.get("or")).toBe(`(white_id.eq.${id},black_id.eq.${id})`);
    expect(url.searchParams.get("status")).toBe("eq.finished");
    expect(url.searchParams.get("limit")).toBe("100");
    if (++calls === 1) return route.fulfill({status:403,json:{message:"Denied"}});
    return route.fulfill({json:[
      {pgn:"1. a3 e5",result:"1-0"}, {pgn:"1. a3 d5",result:"0-1"},
      {pgn:"wrong",result:"1-0"},
    ]});
  });
  await page.goto("/analysis");
  await button(page, "My games").click();
  await explorer(page).getByRole("button",{name:"Retry"}).click();
  await expect(row(page, "a3")).toHaveAccessibleName("a3, 2 Games, White wins 50%, Draw 0%, Black wins 50%");
  await expect(explorer(page)).toContainText("Incomplete records skipped · 1");
  await row(page, "a3").click();
  await expect(row(page, "d5")).toBeVisible();
  expect(calls).toBe(2);
  await button(page, "Masters").click();
  await expect(explorer(page)).toContainText("No moves recorded");
});

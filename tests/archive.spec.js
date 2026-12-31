import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { Chess } from "chess.js";
import { filterArchive } from "../src/utils/archive.js";

const button = (page, name) => page.getByRole("button", { name, exact: true });
const games = JSON.parse(readFileSync("public/master-games.json", "utf8"));

test("all 159 PGNs replay and dates with unknown days are never treated as exact", () => {
  expect(games).toHaveLength(159);
  for (const record of games) {
    const game = new Chess();
    game.loadPgn(record.pgn);
    expect(game.fen()).toBe(record.fen);
    expect(game.history()).toHaveLength(record.move_number);
    expect(game.getHeaders().Result).toBe(record.result);
  }
  const filters = { player: "tal", opening: "caro kann", from: "1949-01-01", to: "1949-12-31" };
  expect(filterArchive(games, filters).length).toBeGreaterThan(0);
  expect(filterArchive(games, { ...filters, to: "1949-01-01" })).toHaveLength(0);
});

test("archive filters combine and replay opens the selected position in Analysis", async ({page}) => {
  await page.goto("/analysis");
  await page.getByRole("link", { name: "Game archive" }).click();
  await expect(page.locator(".gh-game")).toHaveCount(12);
  await button(page, "Next").click();
  await expect(page.getByText("2 / 14", { exact: true })).toBeVisible();
  await page.getByLabel("Player", {exact:true}).fill("fIsChEr");
  await page.getByLabel("Opening or ECO").fill("Sicilian Defense");
  await page.getByLabel("Game result").selectOption("0-1");
  for (const label of ["From date","To date"]) await page.getByLabel(label).fill("1959-10-26");
  const match = page.locator(".gh-game");
  await expect(match).toHaveCount(1);
  await expect(match).toContainText("Mikhail Tal");
  await match.click();
  await expect(page.locator(".gh-page h2").first()).toContainText("Robert James Fischer vs Mikhail Tal");
  await button(page, "Next").click();
  await expect(page.locator(".gh-detail > p")).toContainText("e4");
  await button(page, "Back to results").click();
  await expect(match).toHaveCount(1);
  await match.click();
  await button(page, "Last").click();
  await page.locator(".gh-detail").getByRole("link", { name:"Analysis board" }).click();
  await expect(page.locator(".study-panel code")).toHaveText(games.find(g =>
    g.white.includes("Fischer") && g.date === "1959-10-26").fen);
});

test("phone filters handle invalid dates, empty results, clear and guest boundaries", async ({page}) => {
  await page.setViewportSize({ width:320, height:720 });
  await page.goto("/profile");
  await page.getByRole("link", {name:"Game archive"}).click();
  await page.getByLabel("Opening or ECO").fill("B87");
  await expect(page.locator(".gh-game").first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByLabel("From date").fill("2026-01-01");
  await expect(page.getByText("No matching games")).toBeVisible();
  await page.getByLabel("To date").fill("2025-01-01");
  await expect(page.getByRole("alert")).toContainText("end date");
  await button(page, "Clear filters").click();
  await expect(page.locator(".gh-game")).toHaveCount(12);
  await button(page, "My games").click();
  await expect(page.getByText("Sign in to see your game history.")).toBeVisible();
  await expect(page.locator(".gh-game")).toHaveCount(0);
});

test("signed-in archive searches past the first batch by username and opening", async ({page}) => {
  const id = "11111111-1111-4111-8111-111111111111";
  const other = "22222222-2222-4222-8222-222222222222";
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
  const game = new Chess();
  game.loadPgn("1. e4 c5");
  const row = { white_id:id,black_id:other,created_at:"2026-12-20T10:00:00Z",result:"1-0",
    move_number:2,fen:game.fen(),pgn:"1. e4 c5" };
  await page.route("http://127.0.0.1:59998/**", route => {
    const url = new URL(route.request().url());
    if (url.pathname === "/rest/v1/profiles") return route.fulfill({json:[
      {id,username:"white_player"}, {id:other,username:"rook26",display_name:"Guest Knight"},
    ]});
    if (url.pathname !== "/rest/v1/games") return route.fulfill({json:[]});
    expect(url.searchParams.get("or")).toBe(`(white_id.eq.${id},black_id.eq.${id})`);
    expect(url.searchParams.get("status")).toBe("eq.finished");
    return route.fulfill({json: url.searchParams.get("offset") === "0" ?
      Array.from({length:50}, (_,i)=>({ ...row, id:i, move_number:0, pgn:"",fen:new Chess().fen() })) :
      [{...row,id:51}]});
  });
  await page.goto("/archive?mine=1");
  await page.getByLabel("Player",{exact:true}).fill("rook26");
  await page.getByLabel("Opening or ECO").fill("B20");
  await expect(page.locator(".gh-game")).toHaveCount(1);
  await page.locator(".gh-game").click();
  await expect(page.locator(".gh-moves button")).toHaveCount(2);
  await expect(page.locator(".gh-page h2").first()).toContainText("Guest Knight");
});

import { test, expect } from "@playwright/test";
import { Chess } from "chess.js";
import { insights, finalPhase } from "../src/utils/insights.js";

const initial = new Chess().fen();
const owner = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";
const button = (page, name) => page.getByRole("button", { name, exact: true });

test("all four views match unique finished games and count Black's results correctly", () => {
  const games = [
    ["White", "1-0", 0, 0, ""],
    ["Black", "0-1", 6, 20, "B20 · Sicilian Defense"],
    ["Black", "1-0", 12, 21, "B50 · Sicilian Defense: Modern"],
    ["White", "1/2-1/2", 18, 60, "C60 · Ruy Lopez"],
    ["White", "0-1", 23, 32, ""],
  ].map(([side, result, hour, move_number, opening], id) => ({
    id, side, result, move_number, opening, created_at: new Date(2026, 5, 5, hour).toISOString(),
    fen: id === 3 ? "8/8/3k4/8/8/3K4/8/8 w - - 0 31" : initial,
  }));
  const report = insights([...games, games[1]]);
  expect(report.overall).toMatchObject({wins:2,draws:1,losses:2});
  expect(report.overall.games.map(row => row.outcome)).toEqual(["Win","Win","Loss","Draw","Loss"]);
  for (const rows of Object.values(report.breakdowns)) {
    expect(rows.flatMap(r => r.games.map(g => g.id)).sort()).toEqual([0,1,2,3,4]);
    for (const field of ["wins", "draws", "losses"]) {
      expect(rows.reduce((sum, row) => sum + row[field], 0)).toBe(report.overall[field]);
    }
  }
  expect(report.breakdowns.Colour[1]).toMatchObject({label:"Black",wins:1,losses:1});
  expect(report.breakdowns.Opening.find(row => row.label === "Sicilian Defense").games).toHaveLength(2);
  expect(report.breakdowns["Time of day"].map(row => row.games.length)).toEqual([1,1,1,2]);
  expect(report.breakdowns["Game phase"].map(row => row.label)).toEqual(["No moves","Opening","Middlegame","Endgame"]);
  expect(finalPhase({move_number:30,fen:null})).toBe("Unclassified");
});

async function setup(page, response) {
  await page.route("**/src/utils/supabase.js*", async route => {
    const source = await (await route.fetch()).text();
    await route.fulfill({contentType:"application/javascript",body:source.replace(
      /const supabaseUrl = [^;]+;/, 'const supabaseUrl = "http://127.0.0.1:59998";')});
  });
  await page.addInitScript(id => localStorage.setItem("sb-127-auth-token", JSON.stringify({
    user:{id,user_metadata:{},email:"player@example.invalid"},
    access_token:"fake",refresh_token:"fake",expires_at:4102444800,
  })),owner);
  await page.route("http://127.0.0.1:59998/**", route => {
    const url = new URL(route.request().url());
    if (url.pathname === "/rest/v1/profiles") return route.fulfill({json:[
      {id:owner,username:"home"}, {id:other,username:"away"},
    ]});
    if (url.pathname !== "/rest/v1/games") return route.fulfill({json:[]});
    expect(url.searchParams.get("status")).toBe("eq.finished");
    expect(url.searchParams.get("or")).toBe(`(white_id.eq.${owner},black_id.eq.${owner})`);
    return response(route,url.searchParams);
  });
}

test("guest sees the profile link and sign-in guidance without player data", async ({page}) => {
  await page.goto("/profile");
  await page.getByRole("link",{name:"Player insights"}).click();
  await expect(page.getByText("Sign in to see your player insights.")).toBeVisible();
  await expect(page.locator(".insight-overview")).toHaveCount(0);
  await expect(page.locator("meta[name=robots]")).toHaveAttribute("content", /noindex/);
});

test("a failed request can retry and empty history has no invented percentages", async ({page}) => {
  let calls = 0;
  await setup(page, route => ++calls === 1 ? route.fulfill({status:403,json:{message:"Denied"}}) :
    route.fulfill({json:[]}));
  await page.goto("/profile/insights");
  await button(page,"Retry").click();
  await expect(page.getByText("Finish an online game to see your insights.")).toBeVisible();
  await expect(page.locator(".insight-totals")).toHaveCount(0);
});

test("phone insights include page two, local time and links to game replay", async ({page}) => {
  await page.setViewportSize({width:320,height:720});
  const chess = new Chess();
  chess.loadPgn("1. e4 c5");
  const row = {white_id:other,black_id:owner,result:"0-1",created_at:"2026-12-20T10:00:00Z",
    move_number:2,fen:chess.fen(),pgn:"1. e4 c5",initial_time_seconds:600,increment_seconds:0};
  const last = {...row,id:"33333333-3333-4333-8333-333333333333",result:"1-0"};
  await setup(page,(route,query) => {
    if (query.get("id")) {
      expect(query.get("id")).toBe("eq." + last.id);
      return route.fulfill({json:[last]});
    }
    return route.fulfill({json:query.get("offset")==="0" ?
      Array.from({length:50},(_,i)=>({...row,id:String(i),move_number:0,pgn:"",fen:initial,result:"1/2-1/2"})) :
      [last,{...row,id:"another"}]});
  });
  await page.goto("/profile/insights");
  await expect(page.locator(".insight-totals strong")).toHaveText(["52","1","50","1","1.9%"]);
  const group = page.locator(".insight-row").filter({hasText:"Sicilian Defense"});
  await expect(group).toContainText("Games · 2");
  for (const tab of ["Colour","Game phase","Time of day","Opening"]) {
    await button(page,tab).click();
    await expect(button(page,tab)).toHaveAttribute("aria-pressed","true");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  }
  await group.getByRole("button").click();
  await group.getByRole("link",{name:/Loss/}).click();
  await expect(page.locator(".gh-moves button")).toHaveCount(2);
  await expect(page.locator(".gh-page h2").first()).toContainText("Loss vs away");
});

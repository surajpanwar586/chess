import { test, expect } from "@playwright/test";
import { start, play, view } from "../server/capture.js";
import { create, respond } from "../server/rooms.js";

for (const mode of ["duck","fog"]) {
  test(mode + " ends immediately on king capture", () => {
    const g = start(mode);
    g.board.fill("");
    g.board[4]="K"; g.board[12]="k";
    expect(play(g,"white",{from:4,to:12,revision:0})).toBe(true);
    expect(g.winner).toBe("white");
    expect(g.placing).toBe(false);
    expect(view(g,"black").legal).toEqual([]);
  });
}

test("duck cannot stay, overlap, be captured or let a sliding piece through", () => {
  const g=start("duck");
  const move=(from,to)=>play(g,g.turn,{from,to,revision:g.revision});
  expect(move(8,24)).toBe(true);
  expect(move(undefined,24)).toBe(false);
  expect(move(undefined,16)).toBe(true);
  expect(move(48,32)).toBe(true);
  expect(move(undefined,16)).toBe(false);
  expect(move(undefined,8)).toBe(true);
  expect(move(0,8)).toBe(false);
  expect(move(0,16)).toBe(false);
});

test("fog rejects impersonation, stale actions and expired links",()=>{
  const room=create({mode:"fog",shared:true});
  expect(room.shared).toBe(false);
  const token=room.invite;
  const black=respond(room,{token});
  expect(respond(room,{token})).toBeNull();
  const action={from:12,to:28,revision:0};
  expect(respond(room,{token:black.token,action})).toBeNull();
  expect(respond(room,{token:room.white,action})).toBeTruthy();
  expect(respond(room,{token:black.token,action:{from:52,to:36,revision:0}})).toBeNull();
  room.until=0;
  expect(respond(room,{token:room.white})).toBeNull();
});

const tap = (page,sq)=>page.locator('[data-square="'+sq+'"]').click();
test("duck turn on phone survives refresh",async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await page.goto("/variants/index.html");
  await page.getByText("Duck Chess").click();
  await page.getByText("Same device").click();
  await tap(page,"e2"); await tap(page,"e4");
  await expect(page.locator("#status")).toContainText("Place the duck");
  await page.reload();
  await tap(page,"e5");
  await expect(page.locator("#status")).toHaveText("Black to move");
  await expect(page.locator(".duck")).toHaveAccessibleName("e5 duck");
  const box=await page.locator("#board").boundingBox();
  expect(box.y+box.height).toBeLessThan(568);
});

test("two isolated players only receive their visible squares",async({page,browser})=>{
  await page.goto("/variants/index.html");
  await page.getByText("Fog of War").click();
  await page.getByText("Invite a friend").click();
  await expect(page.locator("#share")).toBeVisible();
  const invite=await page.locator("#share").inputValue();
  const black=await browser.newPage();
  try {
    const response=black.waitForResponse(r=>r.url().endsWith("/api/variant"));
    await black.goto(invite);
    const {state}=await (await response).json();
    expect(state.board.slice(0,32)).toEqual(Array(32).fill(null));
    expect(state.legal).toEqual([]);
    await expect(page.locator('[data-square="e8"]')).toHaveAccessibleName("e8 hidden");
    await tap(page,"e2"); await tap(page,"e4");
    await expect(black.locator("#status")).toHaveText("Black to move");
    await expect(black.locator('[data-square="e4"]')).toHaveAccessibleName("e4 hidden");
    await tap(black,"d7"); await tap(black,"d5");
    await expect(page.locator('[data-square="d5"]')).toHaveAccessibleName("d5 black pawn");
    await expect(page.locator("#message")).toBeEmpty();
  } finally { await black.close(); }
});

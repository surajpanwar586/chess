import {chromium,expect} from "@playwright/test";
import {createServer} from "vite";
import assert from "node:assert/strict";
import {create,opened,respond} from "../server/rooms.js";

const mode="classroom";
assert.equal(create({mode,meeting:"https://example.invalid"}),null);
const room=create({mode});
const host=opened(room,"class");
const student={mode,token:host.invite};
assert.equal(respond(room,student).invite,undefined);
assert.equal(respond(room,{...student,token:"invalid"}),null);
const action={type:"move",san:"e4",revision:0};
assert.equal(respond(room,{...student,action}),null);
assert.equal(respond(room,{mode,token:host.token,action:{...action,san:"e5"}}),null);
assert.equal(respond(room,{mode,token:host.token,action}).state.ply,1);
assert.equal(respond(room,{mode,token:host.token,action}),null);
assert.equal(respond(room,student).state.last.san,"e4");
room.until=Date.now()-1;
assert.equal(respond(room,student),null);
console.log("PASS seat permissions, illegal and stale moves, expiry and meeting validation");

process.env.VITE_SUPABASE_URL="http://127.0.0.1:59998";
process.env.VITE_SUPABASE_PUBLISHABLE_KEY="local-only";
const server=await createServer({cacheDir:"node_modules/.vite-classroom",server:{host:"127.0.0.1",port:5297,strictPort:true}});
let browser;
try {
  await server.listen();
  browser=await chromium.launch({args:["--disable-background-networking"]});
  async function open(width) {
    const page=await browser.newPage({viewport:{width,height:800}});
    await page.route("**/*",route=>{
      const url=route.request().url();
      if(url.startsWith("http://127.0.0.1:5297/"))return route.continue();
      if(url.endsWith("/rpc/list_chess_coaches"))return route.fulfill({json:[{username:"rook",specialty:"Endgames",languages:"English"}]});
      return route.abort();
    });
    page.setDefaultTimeout(6500);
    return page;
  }
  const coach=await open(1280);
  const viewer=await open(320);
  await coach.goto("http://127.0.0.1:5297/learn?view=articles");
  await coach.getByRole("link",{name:"Coaches & Classroom"}).click();
  await expect(coach.getByText("Endgames",{exact:true})).toBeVisible();
  await coach.getByLabel("Google Meet link").fill("https://meet.google.com/abc-defg-hij");
  await coach.getByText("Create classroom").click();
  await coach.context().grantPermissions(["clipboard-read","clipboard-write"]);
  await coach.getByText("Copy student link").click();
  await expect(coach.getByText("Student link copied")).toBeVisible();
  const url=await coach.evaluate(()=>navigator.clipboard.readText());
  await viewer.goto(url);
  await expect(viewer.getByText("Student view")).toBeVisible();
  await expect(viewer.getByRole("link",{name:/Join Google Meet/})).toHaveAttribute("href","https://meet.google.com/abc-defg-hij");
  await expect(viewer.getByRole("button",{name:"Undo"})).toHaveCount(0);
  const pawn=sq=>viewer.locator('[data-square="'+sq+'"] img[alt="wP"]');
  await expect(pawn("e2")).toBeVisible();
  for(const sq of ["e2","e4"]) await coach.locator('[data-square="'+sq+'"]').first().click();
  await expect(pawn("e4")).toBeVisible();
  await expect(viewer.getByText("Black to move")).toBeVisible();
  assert.ok(await viewer.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await coach.reload();
  await coach.getByText("Undo",{exact:true}).click();
  await expect(pawn("e2")).toBeVisible();
  coach.on("dialog",dialog=>dialog.accept());
  await coach.getByText("End lesson").click();
  await expect(viewer.getByText("Lesson ended")).toBeVisible();
  console.log("PASS directory, private classroom, student phone follows e4, host reload, undo and lesson end");
} finally {
  await browser?.close();
  await server.close();
}

import {chromium,expect} from "@playwright/test";
import {createServer} from "vite";
import {Chess} from "chess.js";
import assert from "node:assert/strict";
process.env.VITE_SUPABASE_URL="http://127.0.0.1:59998";
process.env.VITE_SUPABASE_PUBLISHABLE_KEY="local-only";
const server=await createServer({cacheDir:"node_modules/.vite-events",server:{host:"127.0.0.1",port:5296,strictPort:true}});
let browser;
const chess=new Chess();
const game={id:crypto.randomUUID(),white_name:"White player",black_name:"Black player",
  status:"active",format_name:"Arena",event_title:"Test Arena",initial_time_seconds:180,increment_seconds:0};
try {
  await server.listen();
  browser=await chromium.launch({args:["--disable-background-networking"]});
  const page=await browser.newPage({viewport:{width:320,height:800}});
  page.setDefaultTimeout(6000);
  let listed=true;
  await page.route("**/*",route=>{
    const url=new URL(route.request().url());
    if(url.origin==="http://127.0.0.1:5296") return route.continue();
    if(url.origin!=="http://127.0.0.1:59998") return route.abort();
    let json=[];
    switch(url.pathname.split("/").pop()){
      case "chess_broadcasts": json=listed?[{id:"sample",video_id:"test0000000",streamer:"Sample channel",expires_at:new Date(Date.now()+60000).toISOString()}]:[];break;
      case "game_server_time_ms": json=Date.now();break;
      case "live_event_boards":
      case "spectator_games": json=[{...game,fen:chess.fen(),move_number:chess.history().length,state_version:chess.history().length}];break;
    }
    return route.fulfill({json});
  });
  await page.goto("http://127.0.0.1:5296/watch");
  await page.getByRole("link",{name:/Events & Streamers/}).click();
  await expect(page.getByText("Sample channel")).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
  await page.getByText("Load YouTube stream").click();
  await expect(page.locator("iframe")).toHaveAttribute("src","https://www.youtube-nocookie.com/embed/test0000000");
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  listed=false;
  await page.getByText("Refresh",{exact:true}).click();
  await expect(page.locator("iframe")).toHaveCount(0);
  await page.getByRole("link",{name:/Test Arena/}).click();
  const pawn=square=>page.locator('[data-square="'+square+'"] img[alt="wP"]');
  await expect(pawn("e2")).toBeVisible();
  chess.move("e4");
  await expect(pawn("e4")).toBeVisible({timeout:7000});
  await expect(pawn("e2")).toHaveCount(0);
  await expect(page.getByText(/Black to move/)).toBeVisible();
  await page.getByRole("link",{name:/Event boards/}).click();
  await expect(page.getByText("Test Arena")).toBeVisible();
  console.log("PASS 320px event navigation, deferred embed, removal and automatic e2-e4 board update");
} finally {
  await browser?.close();
  await server.close();
}

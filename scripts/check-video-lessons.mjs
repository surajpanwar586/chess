import {chromium,expect} from "@playwright/test";
import {createServer} from "vite";
import {videoLessons} from "../src/utils/videoLessons.js";
import assert from "node:assert/strict";

process.env.VITE_SUPABASE_URL="http://127.0.0.1:59998";
process.env.VITE_SUPABASE_PUBLISHABLE_KEY="local-only";
const server=await createServer({cacheDir:"node_modules/.vite-video",server:{host:"127.0.0.1",port:5293,strictPort:true}});
let browser;
try {
  await server.listen();
  browser=await chromium.launch({args:["--disable-background-networking"]});
  const page=await browser.newPage({viewport:{width:320,height:760}});
  await page.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:5293/")?route.continue():route.abort());
  page.setDefaultTimeout(6500);
  await page.goto("http://127.0.0.1:5293/learn?view=articles");
  await page.getByRole("link",{name:"Videos",exact:true}).click();
  for(const lesson of videoLessons) {
    await page.locator('.lesson-films nav a[href$="drill='+lesson.id+'"]').click();
    const video=page.locator("video");
    await expect(video).toHaveAttribute("aria-label",lesson.title);
    await video.evaluate(el=>el.play());
    await page.waitForFunction(()=>document.querySelector("video")?.currentTime>0.1);
    const state=await video.evaluate(el=>{el.pause();return [el.videoWidth,el.duration,document.documentElement.scrollWidth<=innerWidth];});
    assert.equal(state[0],960);
    assert.ok(Math.abs(state[1]-20)<0.2);
    assert.equal(state[2],true);
    await page.getByRole("button",{name:/0:10/}).click();
    await page.waitForFunction(()=>{const v=document.querySelector("video");return !v.seeking&&v.currentTime>=9.99;});
    console.log("PASS",lesson.id,"inline playback, duration, seeking and layout");
    await page.setViewportSize({width:1280,height:820});
  }
  await page.getByRole("link",{name:/Practice this position/}).click();
  await expect(page.getByRole("combobox",{name:"Endgame"})).toHaveValue("pawn");
  console.log("PASS matching practice drill");
} finally {
  await browser?.close();
  await server.close();
}

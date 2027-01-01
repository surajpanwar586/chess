import {chromium,expect} from "@playwright/test";
import {createServer} from "vite";

process.env.VITE_SUPABASE_URL="http://127.0.0.1:59998";
process.env.VITE_SUPABASE_PUBLISHABLE_KEY="local-only";
const server=await createServer({cacheDir:"node_modules/.vite-vote",server:{host:"127.0.0.1",port:5290,strictPort:true}});
let browser;
try {
  await server.listen();
  browser=await chromium.launch({args:["--disable-background-networking"]});
  const page=async(width)=>{
    const tab=await browser.newPage({viewport:{width,height:800}});
    await tab.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:5290/")?route.continue():route.abort());
    tab.setDefaultTimeout(9000);
    return tab;
  };
  const host=await page(320);
  const guest=await page(1000);
  const button=(p,name)=>p.getByRole("button",{name,exact:true});
  await host.goto("http://127.0.0.1:5290/community");
  await host.getByRole("link",{name:"Vote Chess"}).click();
  await button(host,"Create private room").click();
  await host.context().grantPermissions(["clipboard-read","clipboard-write"]);
  await button(host,"Copy Black 1").click();
  await expect(button(host,"Copied Black 1")).toBeVisible();
  const url=await host.evaluate(()=>navigator.clipboard.readText());
  await guest.goto(url);
  await button(guest,"Join team").click();
  await expect(guest.getByText("You play Black")).toBeVisible();
  await button(host,"Start voting").click();
  await host.getByLabel("Legal moves").selectOption("e4");
  await button(host,"Vote").click();
  await expect(host.getByRole("status").filter({hasText:"Your vote"})).toHaveText("Your vote · e4");
  await host.reload();
  await expect(host.getByText("Your vote · e4")).toBeVisible();
  await host.locator('[data-square="d2"]').first().click();
  await host.locator('[data-square="d4"]').first().click();
  await button(host,"Change vote").click();
  await expect(host.getByText("Your vote · d4")).toBeVisible();
  await expect(guest.getByText("1 vote")).toHaveCount(0);
  await expect(host.locator(".vote-page").evaluate(el=>el.scrollWidth<=el.clientWidth)).resolves.toBe(true);
  console.log("PASS phone and desktop invite, start, move selector, seat reload, board taps, vote change and phone width");
} finally {
  await browser?.close();
  await server.close();
}

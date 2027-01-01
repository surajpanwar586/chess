import {chromium,expect} from "@playwright/test";
import {createServer} from "vite";
import assert from "node:assert/strict";
process.env.VITE_SUPABASE_URL="http://127.0.0.1:59998";
process.env.VITE_SUPABASE_PUBLISHABLE_KEY="local-only";
const server=await createServer({cacheDir:"node_modules/.vite-news",server:{host:"127.0.0.1",port:5294,strictPort:true}});
let browser;
let articles=[];
try {
  await server.listen();
  browser=await chromium.launch({args:["--disable-background-networking"]});
  async function open(admin) {
    const p=await browser.newPage({viewport:{width:admin?320:1280,height:820}});
    p.setDefaultTimeout(6000);
    if(admin) await p.addInitScript(()=>localStorage.setItem("sb-127-auth-token",JSON.stringify({
      user:{id:"editor",user_metadata:{},email:"editor@example.invalid"},access_token:"fake",refresh_token:"fake",expires_at:4102444800
    })));
    await p.route("**/*",route=>{
      const req=route.request();
      const url=new URL(req.url());
      if(url.origin==="http://127.0.0.1:5294") return route.continue();
      if(url.origin!=="http://127.0.0.1:59998") return route.abort();
      let json=[];
      switch(url.pathname.split("/").pop()){
        case "can_publish_news": json=admin; break;
        case "edit_chess_news": {
          assert.ok(admin);
          const data=req.postDataJSON();
          articles=data.p_action==="publish"?[{id:"news",title:data.p_title,body:data.p_body,published_at:new Date().toISOString()}]:[];
          json="news";break;
        }
        case "chess_news": json=articles;break;
        case "chess_leaderboard": json=[{username:"rook",player_name:"Rook",position_no:1,rating:135,rated_games:10}];break;
        case "chess_player_card": json={username:"rook",ratings:{bullet:{rating:135,games:10}}};break;
      }
      return route.fulfill({json});
    });
    await p.goto("http://127.0.0.1:5294/community/news");
    return p;
  }
  const phone=await open(true);
  await phone.getByText("Write news").click();
  await phone.getByLabel("Headline").fill("Chess update");
  await phone.getByLabel("Article",{exact:true}).fill("Registration opens on Friday.");
  await phone.getByRole("button",{name:"Publish news"}).click();
  await expect(phone.getByText("Article published.")).toBeVisible();
  const guest=await open(false);
  await expect(guest.getByRole("heading",{name:"Chess update"})).toBeVisible();
  await expect(guest.getByText("Write news")).toHaveCount(0);
  phone.on("dialog",d=>d.accept());
  await phone.getByText("Withdraw",{exact:true}).click();
  await expect(phone.getByText(/No announcements/)).toBeVisible();
  await phone.getByRole("link",{name:"Players & Ratings"}).click();
  await phone.getByRole("link",{name:"Rook",exact:true}).click();
  await expect(phone.locator(".player-pools")).toContainText("135.00");
  const overflow=await phone.evaluate(()=>[...document.querySelectorAll(".chess-guide,.chess-guide *")]
    .filter(el=>el.getBoundingClientRect().right>innerWidth+1).map(el=>[el.tagName,el.className,el.getBoundingClientRect().right]));
  assert.deepEqual(overflow,[]);
  assert.ok(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),
    JSON.stringify(await phone.evaluate(()=>[document.documentElement.scrollWidth,...[...document.querySelectorAll("*")]
      .filter(el=>el.getBoundingClientRect().right>innerWidth+0.5 || el.scrollWidth>el.clientWidth+1 && el.clientWidth>0)
      .map(el=>[el.tagName,el.className,el.clientWidth,el.scrollWidth,el.getBoundingClientRect().right]).slice(0,16)])));
  await phone.getByRole("link",{name:"Glossary"}).click();
  await phone.getByRole("searchbox").fill("zugzwang");
  await expect(phone.locator("dt")).toHaveCount(1);
  await expect(phone.locator("dt")).toHaveText("Zugzwang");
  console.log("PASS mobile publish, guest reading, withdrawal, rankings, player profile and glossary");
} finally {
  await browser?.close();
  await server.close();
}

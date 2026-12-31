import { test, expect } from "@playwright/test";

const puzzle = { id:"abc12", rating:1234, fen:"rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1" };

async function setup(page, signedIn=false) {
  const library=[], moves=[];
  await page.route("**/src/utils/supabase.js*", async route => {
    const source = await (await route.fetch()).text();
    await route.fulfill({ contentType:"application/javascript",
      body:source.replace(/const supabaseUrl = [^;]+;/, 'const supabaseUrl = "http://127.0.0.1:59998";') });
  });
  if (signedIn) await page.addInitScript(() => {
    localStorage.setItem("sb-127-auth-token",JSON.stringify({
      user:{id:"11111111-1111-4111-8111-111111111111",user_metadata:{},email:"test@example.invalid"},
      access_token:"fake",refresh_token:"fake",expires_at:4102444800,
    }));
  });
  await page.route("http://127.0.0.1:59998/**",route=>{
    const req=route.request();
    if (req.url().includes("/functions/v1/puzzle-play")) {
      const body=req.postDataJSON();
      if(body.action==="next") return route.fulfill({json:{...puzzle,playerRating:1200}});
      moves.push(body);
      return route.fulfill({json:{correct:body.move==="e2e4",solved:body.move==="e2e4"}});
    }
    if(req.url().includes("/rest/v1/rpc/puzzle_library")){
      const body=req.postDataJSON();
      library.push(body);
      return route.fulfill({json:body.p_mode==="custom" ?
        (body.p_min>1234 ? {empty:true} : puzzle) :
        body.p_mode==="archive" ? [{...puzzle,date:"2026-12-20"}] : [puzzle]});
    }
    return route.fulfill({json:[]});
  });
  await page.goto("/puzzles");
  await expect(page.locator(".pz-board")).toBeVisible();
  return {library,moves};
}

async function move(page,from,to) {
  for(const square of [from,to]) await page.locator('[data-square="'+square+'"]').click();
}

test("Guest misses return after reload and can be solved from the beginning",async({page})=>{
  await setup(page);
  await move(page,"d2","d4");
  await expect(page.getByText("Try another move.")).toBeVisible();
  await page.reload();
  await page.getByRole("button",{name:"Missed",exact:true}).click();
  await expect(page.getByLabel("Retry missed puzzles")).toContainText("abc12");
  await move(page,"e2","e4");
  await expect(page.getByText("Solved! Well played.")).toBeVisible();
  await page.getByText("Try again",{exact:true}).click();
  await expect(page.getByText("Find the best move.")).toBeVisible();
});

test("Custom rating validates bounds, combines a theme and handles no matches on mobile",async({page})=>{
  await page.setViewportSize({width:320,height:720});
  const {library}=await setup(page);
  await page.getByLabel("Difficulty").selectOption("5");
  await page.getByLabel("Theme").selectOption("fork");
  await page.getByLabel("Minimum rating").fill("1600");
  await expect(page.getByText("Apply range")).toBeDisabled();
  await page.getByLabel("Maximum rating").fill("1700");
  await page.getByText("Apply range").click();
  await expect(page.getByText(/No matching puzzles/)).toBeVisible();
  expect(library.at(-1)).toMatchObject({p_mode:"custom",p_min:1600,p_max:1700,p_theme:"fork"});
  await page.getByLabel("Minimum rating").fill("1234");
  await page.getByLabel("Maximum rating").fill("1234");
  await page.getByText("Apply range").click();
  await expect(page.locator(".pz-board")).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("Account misses and past dates use unrated moves without daily credit",async({page})=>{
  const {library,moves}=await setup(page,true);
  for(const mode of ["Missed","Archive"]){
    await page.getByRole("button",{name:mode,exact:true}).click();
    await expect(page.locator(".pz-review select")).toContainText(mode==="Archive"?"2026-12-20":"abc12");
    await move(page,"e2","e4");
    await expect(page.getByText("Solved! Well played.")).toBeVisible();
    expect(moves.at(-1)).toMatchObject({account:null,action:"move",history:[]});
    expect(moves.at(-1)).not.toHaveProperty("day");
  }
  expect(library.map(row=>row.p_mode)).toEqual(["missed","archive"]);
});

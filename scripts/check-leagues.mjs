// Local integration check. Requires PostgreSQL 17 binaries on PATH and Playwright Chromium.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";

const root = mkdtempSync(join(tmpdir(), "leagues-test-"));
const dir = join(root, "db");
const port = String(50000 + Math.floor(Math.random()*14000));
const env = { ...process.env, PGPASSWORD: randomUUID() };
function run(command,args,input="") {
  const r = spawnSync(command, args, { env, windowsHide:true, timeout:30000,
    encoding:"utf8", ...(command==="pg_ctl" ? {stdio:"ignore"} : {input}) });
  if (r.status !== 0) throw Error(command + " " + (r.error || r.stderr || "failed"));
  return r.stdout;
}
function sql(input) {
  return run("psql",["-X","-qAt","-v","ON_ERROR_STOP=1","-h","127.0.0.1","-p",port,"-U","postgres","-d","postgres"],input+"\n").trim();
}
let db, browser, server;
try {
  const pw = join(root,"pw");
  writeFileSync(pw,env.PGPASSWORD);
  run("initdb",["--no-sync","-D",dir,"-U","postgres","-A","scram-sha-256","--pwfile="+pw,"--locale=C","-E","UTF8"]);
  run("pg_ctl",["-D",dir,"-l",join(root,"pg.log"),"-o","-p "+port+" -h 127.0.0.1","-w","start"]);
  db=true;
  const ids = Array.from({ length: 4 }, () => randomUUID());
  sql(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT current_setting('test.uid',true)::uuid$$;
    CREATE SCHEMA cron;
    CREATE FUNCTION cron.schedule(text,text,text) RETURNS int LANGUAGE sql AS $$SELECT 1$$;
    CREATE TABLE public.profiles(id uuid PRIMARY KEY, username text, display_name text);
    CREATE TABLE public.games(id uuid PRIMARY KEY, white_id uuid, black_id uuid, rated boolean, status text,result text);
    CREATE TABLE public.rated_game_log(game_id uuid PRIMARY KEY,processed_at timestamptz);
    INSERT INTO public.profiles VALUES ${ids.map((id,i) => "('" + id + "','Player" + i + "',null)").join(",")};
  `);
  sql(readFileSync("supabase/migrations/202701010002_weekly_leagues.sql","utf8"));
  const standings = (previous=false, player=null) => JSON.parse(sql(
    (player === null ? "SET ROLE anon;" : "SET ROLE authenticated;SET test.uid='" + ids[player] + "';") +
    "SELECT public.weekly_leagues(" + previous + ");"));
  assert.deepEqual(standings().rows, []);
  assert.throws(() => sql("SET ROLE anon; SELECT * FROM chess_leagues.results;"), /permission denied/);
  assert.throws(() => sql("SET ROLE authenticated; SELECT chess_leagues.close_weeks();"), /permission denied/);
  function game(weeks,white,black,result,rated=true) {
    const id = randomUUID();
    sql(`INSERT INTO public.games VALUES ('${id}','${ids[white]}','${ids[black]}',${rated},'finished','${result}');
      INSERT INTO public.rated_game_log VALUES ('${id}',(date_trunc('week',now() AT TIME ZONE 'UTC')
        - interval '${weeks} weeks') AT TIME ZONE 'UTC');`);
  }
  sql("UPDATE chess_leagues.season SET starts=starts-14;");
  game(2,0,2,"1-0"); game(2,1,3,"1-0"); game(2,2,3,"1/2-1/2");
  game(1,0,1,"1-0"); game(1,3,2,"0-1");
  game(0,0,2,"1/2-1/2"); game(0,1,3,"0-1"); game(0,1,0,"1-0",false);
  sql("SELECT chess_leagues.close_weeks(); SELECT chess_leagues.close_weeks();");
  assert.equal(sql("SELECT count(*) FROM chess_leagues.results;"),"8");
  const last = standings(true).rows;
  assert.deepEqual(last.map(r => [r.name,r.tier,r.nextTier]),[
    ["Player2",1,2],["Player3",1,1],["Player0",2,3],["Player1",2,1],
  ]);
  assert.ok(last.every(row => !row.mine));
  const live = standings(false,0);
  assert.deepEqual(live.rows.map(r => [r.name,r.points,r.games,r.tier]),[
    ["Player3",3,1,1],["Player1",0,1,1],["Player2",1,1,2],["Player0",1,1,3],
  ]);
  assert.deepEqual(live.rows.filter(row=>row.mine).map(row=>row.name),["Player0"]);
  assert.ok(!ids.some(id => JSON.stringify(live).includes(id)));
  console.log("PASS weekly reset, tied promotion, relegation, UTC boundaries, casual exclusion, privacy and repeat rollover");
  process.env.VITE_SUPABASE_URL="http://127.0.0.1:59998";
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY="test";
  server=await createServer({server:{host:"127.0.0.1",port:5288,strictPort:true}});
  await server.listen();
  browser=await chromium.launch();
  for (const player of [null,0]) {
    const page=await browser.newPage({viewport:{width:player===null?320:1280,height:900}});
    page.setDefaultTimeout(10000);
    if(player===0) await page.addInitScript(id=>localStorage.setItem("sb-127-auth-token",JSON.stringify({
      user:{id,user_metadata:{},email:"test@example.invalid"},access_token:"fake",refresh_token:"fake",expires_at:4102444800,
    })),ids[player]);
    await page.route("http://127.0.0.1:59998/**",route=>{
      const req=route.request();
      if(!req.url().endsWith("/rpc/weekly_leagues")) return route.fulfill({json:[]});
      return route.fulfill({json:standings(req.postDataJSON().p_previous,player)});
    });
    await page.goto("http://127.0.0.1:5288/community");
    await page.getByRole("link",{name:/Weekly leagues/}).click();
    const click = name=>page.getByRole("button",{name,exact:true}).click();
    const table = page.getByRole("table");
    await expect(table).toContainText(player===null?"Player3":"Player0");
    await expect(table).toContainText(player===null?"Promote":"Stay");
    if(player===0) await expect(table).toContainText("You");
    await click("Last week");
    await click("Silver");
    await expect(table).toContainText("Player1");
    await expect(table).toContainText("Relegated");
    await expect(table).toContainText("Promoted");
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.close();
  }
  console.log("PASS mobile guest standings and signed-in division, previous week and tier navigation");
} finally {
  await browser?.close();
  await server?.close();
  if(db) run("pg_ctl",["-D",dir,"-m","fast","-w","stop"]);
  rmSync(root,{recursive:true,force:true});
}

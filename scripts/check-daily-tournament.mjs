// Local integration check. Requires PostgreSQL 17 binaries on PATH and Playwright Chromium.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";

const root = mkdtempSync(join(tmpdir(), "cup-test-"));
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
  const ids = Array.from({ length: 9 }, () => randomUUID());
  sql(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('test.uid',true),'')::uuid$$;
    CREATE ROLE service_role;
    CREATE TABLE auth.users(id uuid PRIMARY KEY);
    CREATE TABLE public.profiles(id uuid PRIMARY KEY,username text,display_name text);
    CREATE TABLE public.games(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),white_id uuid,black_id uuid,status text,
      move_number int DEFAULT 0,result text,clock_enabled boolean,rated boolean,initial_time_seconds int,increment_seconds int,
      white_remaining_ms bigint,black_remaining_ms bigint,last_move_at timestamptz,created_at timestamptz DEFAULT now(),end_reason text);
    CREATE TABLE public.play_bans(user_id uuid);
    CREATE SCHEMA cron;
    CREATE TABLE cron.jobs(command text);
    CREATE FUNCTION cron.schedule(text,text,text) RETURNS void LANGUAGE sql AS $$INSERT INTO cron.jobs VALUES($3)$$;
    INSERT INTO auth.users VALUES ${ids.map(id=>"('"+id+"')").join(",")};
    INSERT INTO public.profiles VALUES ${ids.map((id,i)=>"('"+id+"','Player"+i+"','Player"+i+"')").join(",")};
  `);
  const daily=readFileSync("supabase/migrations/202612250015_daily_chess.sql","utf8");
  sql(daily.slice(0,daily.indexOf("CREATE FUNCTION public.create_daily_invite"))+"COMMIT;");
  sql(readFileSync("supabase/migrations/202701010008_daily_tournaments.sql","utf8"));
  const tick=sql("SELECT command FROM cron.jobs");
  const call=(i,a="view")=>JSON.parse(sql("SET ROLE authenticated; SET test.uid='"+ids[i]+"';SELECT public.daily_tournament('"+a+"');"));
  assert.throws(()=>sql("SET ROLE anon; SELECT public.daily_tournament()"),/permission denied/);
  assert.throws(()=>sql("SET ROLE authenticated; SELECT public.daily_advance(1)"),/permission denied/);
  assert.equal(call(0,"join").waiting,1);
  assert.equal(call(0,"join").waiting,1);
  assert.equal(call(0,"leave").waiting,0);
  for(let i=0;i<8;i++) call(i,"join");
  assert.equal(call(0,"leave").stage,1);
  assert.equal(call(8).joined,false);
  assert.equal(call(0).games.length,3);
  assert.equal(sql("SELECT count(distinct (least(white_id,black_id),greatest(white_id,black_id))) FROM games WHERE move_deadline>now() AND daily_days=1"),"12");
  const finish="UPDATE games g SET status='finished',result=CASE WHEN a.seed>b.seed THEN '1-0' ELSE '0-1' END FROM daily_entries a,daily_entries b WHERE a.player=g.white_id AND b.player=g.black_id AND g.status='active'";
  sql(finish+" AND g.id<>(SELECT id FROM games LIMIT 1);"+tick);
  assert.equal(call(0).stage,1);
  sql(finish+";"+tick+";"+tick);
  const cup=call(0);
  assert.equal(cup.stage,2);
  assert.deepEqual(cup.ranks.filter(x=>x.round===2).map(x=>x.name).sort(),["Player2","Player3","Player6","Player7"]);
  assert.equal(call(0).games,null);
  assert.equal(sql("SELECT count(*) FROM games"),"18");
  console.log("PASS enrollment, permissions, 12 group games, last result, scheduled advancement, six final games");
  process.env.VITE_SUPABASE_URL="http://127.0.0.1:59998";
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY="test";
  server=await createServer({cacheDir:"node_modules/.vite-cup",server:{host:"127.0.0.1",port:5296,strictPort:true}});
  await server.listen();
  browser=await chromium.launch();
  async function open(player) {
    const page=await browser.newPage({viewport:{width:player===null?1280:320,height:700}});
    if(player!==null) await page.addInitScript(id=>localStorage.setItem("sb-127-auth-token",JSON.stringify({
      user:{id,user_metadata:{},email:"test@example.invalid"},access_token:"fake",refresh_token:"fake",expires_at:4102444800,
    })),ids[player]);
    await page.route("http://127.0.0.1:59998/**",route=>{
      const req=route.request();
      if(req.url().endsWith("/rpc/daily_tournament")) return route.fulfill({json:call(player,req.postDataJSON().p_action)});
      return route.fulfill({json:[]});
    });
    await page.goto("http://127.0.0.1:5296/play/daily");
    return page;
  }
  const phone=await open(2);
  const panel=phone.getByRole("region",{name:"Daily tournament"});
  await expect(panel.getByText(/Round 2/)).toBeVisible();
  await expect(panel.getByRole("link")).toHaveCount(3);
  assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth));
  sql("UPDATE games SET status='finished',result='1/2-1/2' WHERE status='active';");
  await panel.getByText("Refresh tournament").click();
  await expect(panel.getByText(/Winner.*Player2/)).toBeVisible();
  assert.equal(call(0).ranks[0].points,1.5);
  await panel.getByText("Join tournament").click();
  await expect(panel.getByText("Leave tournament")).toBeVisible();
  await panel.getByText("Leave tournament").click();
  await expect(panel.getByText("Join tournament")).toBeVisible();
  console.log("PASS mobile standings, game links, tied final, winner and re-entry");
} finally {
  await browser?.close();
  await server?.close();
  if(db) run("pg_ctl",["-D",dir,"-m","fast","-w","stop"]);
  rmSync(root,{recursive:true,force:true});
}

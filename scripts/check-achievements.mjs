// Local integration check. Requires PostgreSQL 17 binaries on PATH and Playwright Chromium.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";

const root = mkdtempSync(join(tmpdir(), "achievement-test-"));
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
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('test.uid',true),'')::uuid$$;
    CREATE TABLE auth.users(id uuid PRIMARY KEY);
    CREATE TABLE public.games(white_id uuid,black_id uuid,status text,result text);
    CREATE TABLE public.puzzle_results(user_id uuid,puzzle_id text,correct boolean);
    CREATE TABLE public.daily_puzzles(puzzle_day date PRIMARY KEY,puzzle_id text);
    CREATE TABLE public.daily_puzzle_solves(user_id uuid,puzzle_day date);
    INSERT INTO auth.users VALUES ${ids.map(id=>"('"+id+"')").join(",")};
  `);
  sql(readFileSync("supabase/migrations/202701010006_achievements.sql","utf8"));
  const asUser=i=>i===null?"SET ROLE anon;":"SET ROLE authenticated;SET test.uid='"+ids[i]+"';";
  const visit=i=>sql(asUser(i)+"SELECT public.record_daily_visit();");
  const read=i=>JSON.parse(sql(asUser(i)+"SELECT public.my_achievements();"));
  assert.throws(()=>read(null),/permission denied/);
  assert.throws(()=>visit(null),/permission denied/);
  assert.throws(()=>sql(asUser(1)+"SELECT * FROM public.player_badges;"),/permission denied/);
  assert.throws(()=>sql(asUser(1)+"INSERT INTO public.daily_visits VALUES ('"+ids[1]+"',current_date);"),/permission denied/);
  const today=visit(0);
  assert.equal(today,sql("SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date;"));
  assert.equal(visit(0),today);
  const [a,b,c]=ids;
  const date="date '"+today+"'";
  sql(`
    INSERT INTO public.games VALUES ('${a}','${b}','finished','1-0'),('${b}','${a}','finished','0-1'),
      ('${a}','${b}','finished','1/2-1/2'),('${a}','${b}','active','1-0');
    INSERT INTO public.puzzle_results VALUES ('${a}','p1',true),('${a}','p2',false);
    INSERT INTO public.daily_puzzles VALUES (${date},'p1'),(${date}-1,'p3');
    INSERT INTO public.daily_puzzle_solves VALUES ('${a}',${date}),('${a}',${date}-1);
    INSERT INTO public.daily_visits SELECT '${a}',${date}-n FROM generate_series(1,6) n;
    INSERT INTO public.daily_visits SELECT '${b}',${date}-n FROM generate_series(2,31) n;
  `);
  const first=read(0);
  assert.deepEqual([first.wins,first.solves,first.streak,first.best],[2,2,7,7]);
  assert.deepEqual(Object.keys(first.awards).sort(),["solve_1","visit_1","visit_7","win_1"]);
  assert.deepEqual(read(0),first);
  const missed=read(1);
  assert.deepEqual([missed.wins,missed.solves,missed.streak,missed.best],[0,0,1,30]);
  assert.ok(missed.awards.visit_30);
  sql(`INSERT INTO public.games SELECT '${c}','${b}','finished','1-0' FROM generate_series(1,50);
    INSERT INTO public.puzzle_results SELECT '${c}',n::text,true FROM generate_series(1,100) n;
    INSERT INTO public.daily_visits SELECT '${c}',${date}-n FROM generate_series(1,29) n;`);
  assert.equal(Object.keys(read(2).awards).length,9);
  assert.equal(Object.keys(read(2).awards).length,9);
  console.log("PASS duplicate visits and awards, access, prior results, distinct solves, streak gaps and all thresholds");
  process.env.VITE_SUPABASE_URL="http://127.0.0.1:59998";
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY="test";
  server=await createServer({cacheDir:"node_modules/.vite-achievements",server:{host:"127.0.0.1",port:5294,strictPort:true}});
  await server.listen();
  browser=await chromium.launch();
  async function open(player) {
    const page=await browser.newPage({viewport:{width:player===null?1280:320,height:700}});
    if(player!==null) await page.addInitScript(id=>localStorage.setItem("sb-127-auth-token",JSON.stringify({
      user:{id,user_metadata:{},email:"test@example.invalid"},access_token:"fake",refresh_token:"fake",expires_at:4102444800,
    })),ids[player]);
    await page.route("http://127.0.0.1:59998/**",route=>{
      const req=route.request();
      if(req.url().endsWith("/rpc/record_daily_visit")) return route.fulfill({json:visit(player)});
      if(req.url().endsWith("/rpc/my_achievements")) return route.fulfill({json:read(player)});
      return route.fulfill({json:[]});
    });
    await page.goto("http://127.0.0.1:5294/profile");
    if(player!==null) await expect.poll(()=>sql("SELECT count(*) FROM public.daily_visits WHERE player='"+ids[player]+"';")).toBe("1");
    await page.getByRole("link",{name:"Achievements",exact:true}).click();
    return page;
  }
  const guest=await open(null);
  await expect(guest.locator(".achievements")).toContainText("Sign in");
  await expect(guest.locator(".achievements article")).toHaveCount(0);
  const phone=await open(3);
  await expect(phone.locator(".achievements .earned")).toHaveCount(1);
  await expect(phone.locator(".achievements article")).toHaveCount(9);
  await expect(phone.locator(".achievements .earned")).toContainText("First visit");
  assert.ok(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await phone.reload();
  await expect(phone.locator(".achievements .earned")).toHaveCount(1);
  assert.equal(sql("SELECT count(*) FROM public.player_badges WHERE player='"+ids[3]+"';"),"1");
  console.log("PASS guest privacy, foreground visit, Profile navigation, 320px layout and reload");
} finally {
  await browser?.close();
  await server?.close();
  if(db) run("pg_ctl",["-D",dir,"-m","fast","-w","stop"]);
  rmSync(root,{recursive:true,force:true});
}

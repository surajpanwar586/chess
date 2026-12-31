// Local integration check. Requires PostgreSQL 17 binaries on PATH and Playwright Chromium.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";

const root = mkdtempSync(join(tmpdir(), "battle-test-"));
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
const ids = [randomUUID(),randomUUID(),randomUUID()];
function action(player, request) {
  const {p_action, p_room, p_revision, p_move} = request;
  const arg = value => value == null ? "null" : "'" + String(value).replaceAll("'","''") + "'";
  return JSON.parse(sql("set role authenticated; set test.uid='"+ids[player]+"'; select public.puzzle_battle("+
    [p_action,p_room,p_revision,p_move].map(arg).join(",")+");"));
}
let db, browser, server;
try {
  const pw = join(root,"pw");
  writeFileSync(pw,env.PGPASSWORD);
  run("initdb",["--no-sync","-D",dir,"-U","postgres","-A","scram-sha-256","--pwfile="+pw,"--locale=C","-E","UTF8"]);
  run("pg_ctl",["-D",dir,"-l",join(root,"pg.log"),"-o","-p "+port+" -h 127.0.0.1","-w","start"]);
  db=true;
  sql(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    insert into auth.users values ${ids.map(id=>"('"+id+"')").join(",")};
    create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
    create function auth.jwt() returns jsonb language sql as $$select '{}'::jsonb$$;
    create table public.play_bans(user_id uuid);
    create table public.puzzles(id text primary key,rating int,fen text,moves text);
    insert into public.puzzles select n::text,900+n,
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1','e2e4 e7e5 g1f3'
      from generate_series(1,10) n;
  ` + readFileSync("supabase/migrations/202612310001_puzzle_battles.sql","utf8"));
  sql(readFileSync("scripts/verify-puzzle-library.sql","utf8"));
  console.log("PASS: custom ranges, themes, archive, pagination and private misses");
  assert.equal(sql("select has_function_privilege('anon','public.puzzle_battle(text,uuid,integer,text)','execute')"),"f");
  assert.equal(sql("select has_table_privilege('authenticated','public.puzzle_battles','select,update')"),"f");
  sql("insert into public.play_bans values ('"+ids[2]+"')");
  assert.throws(()=>action(2,{p_action:"create"}),/eligible account/);
  sql("delete from public.play_bans");
  const old=action(2,{p_action:"create"}).room;
  assert.equal(action(2,{p_action:"create"}).room,old);
  sql("update public.puzzle_battles set created_at=now()-interval '11 minutes'");
  assert.throws(()=>action(1,{p_action:"join",p_room:old}),/Battle unavailable/);
  assert.equal(action(2,{p_action:"status",p_room:old}).phase,"expired");
  process.env.VITE_SUPABASE_URL="http://127.0.0.1:59998";
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY="test";
  server=await createServer({server:{host:"127.0.0.1",port:5281,strictPort:true}});
  await server.listen();
  browser=await chromium.launch();
  const pages=await Promise.all([0,1].map(async player=>{
    const page=await browser.newPage({viewport:{width:player?360:1280,height:900}});
    await page.addInitScript(id=>localStorage.setItem("sb-127-auth-token",JSON.stringify({
      user:{id,user_metadata:{},email:"test@example.invalid"},access_token:"fake",refresh_token:"fake",expires_at:4102444800,
    })),ids[player]);
    await page.route("http://127.0.0.1:59998/**",route=>{
      if (!route.request().url().includes("/rpc/puzzle_battle")) return route.fulfill({json:[]});
      return route.fulfill({json:action(player,route.request().postDataJSON())});
    });
    return page;
  }));
  const [a,b]=pages;
  await a.goto("http://127.0.0.1:5281/puzzles?battle=");
  await a.getByText("Create battle").click({timeout:7000});
  const link=await a.getByLabel("Invite link").inputValue({timeout:7000});
  const room=new URL(link).searchParams.get("battle");
  await b.goto(link);
  await b.getByText("Join battle",{exact:true}).click({timeout:7000});
  await expect(b.locator(".battle-scores")).toBeVisible();
  const early=action(1,{p_action:"move",p_room:room,p_revision:0,p_move:"e2e4"});
  assert.equal(early.phase,"ready");
  assert.equal(early.revision,0);
  assert.equal(early.puzzle,null);
  for (const p of pages) await expect(p.locator(".battle .pz-board")).toBeVisible({timeout:10000});
  const start=ids.slice(0,2).map((_,i)=>action(i,{p_action:"status",p_room:room}).puzzle);
  assert.deepEqual(start[0],start[1]);
  assert.deepEqual(Object.keys(start[0]).sort(),["fen","history","id","rating"]);
  assert.deepEqual(start[0].history,[]);
  assert.throws(()=>action(2,{p_action:"join",p_room:room}),/Battle unavailable/);
  assert.equal(await b.evaluate(()=>document.documentElement.scrollWidth<=360),true);
  const move=async(p,from,to)=>{
    for(const square of [from,to]) await p.locator('[data-square="'+square+'"]').click({timeout:3000});
  };
  await move(a,"e2","e4");
  await expect(a.locator(".battle-panel [role=status]")).toContainText("Correct");
  const stale=action(0,{p_action:"move",p_revision:0,p_move:"e2e4",p_room:room});
  assert.equal(stale.revision,1);
  assert.deepEqual(stale.misses,[0,0]);
  assert.deepEqual(stale.puzzle.history,["e2e4","e7e5"]);
  assert.ok(stale.ms>150000 && stale.ms<=180000);
  await a.reload();
  await expect(a.locator(".battle .pz-board")).toBeVisible();
  await move(a,"g1","f3");
  await expect(a.locator(".battle-scores strong")).toHaveText(["1","0"]);
  await expect(b.locator(".battle-scores strong")).toHaveText(["0","1"]);
  await move(b,"e2","e4");
  await expect(b.locator(".battle-panel [role=status]")).toContainText("Correct");
  await move(b,"g1","f3");
  await expect(a.locator(".battle-scores strong")).toHaveText(["1","1"]);
  await move(a,"e2","e4");
  await expect(a.locator(".battle-panel [role=status]")).toContainText("Correct");
  await move(a,"g1","f3");
  await expect(b.locator(".battle-scores strong")).toHaveText(["1","2"]);
  for(let n=1;n<=3;n++){
    await move(b,"d2","d4");
    await expect(b.locator(".battle-scores small").first()).toContainText(n+"/3");
  }
  await expect(a.getByText("You win",{exact:true})).toBeVisible();
  await expect(b.getByText("Opponent wins",{exact:true})).toBeVisible();
  await browser.close();
  sql("update public.puzzle_battles set misses='{0,0}',starts=now()-interval '181 seconds'");
  const expired=action(1,{p_action:"move",p_room:room,p_move:"e2e4",p_revision:5});
  assert.equal(expired.phase,"over");
  assert.equal(expired.revision,5);
  console.log("PASS: private seats, shared clock, replay protection, reload, two live scores, mobile, three mistakes and timeout");
} finally {
  await browser?.close();
  await server?.close();
  if(db) run("pg_ctl",["-D",dir,"-m","fast","-w","stop"]);
  rmSync(root,{recursive:true,force:true});
}

// Local integration check. Requires PostgreSQL 17 binaries on PATH and Playwright Chromium.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";

const root = mkdtempSync(join(tmpdir(), "clubs-test-"));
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
    INSERT INTO auth.users VALUES ${ids.map(id=>"('"+id+"')").join(",")};
    INSERT INTO public.profiles VALUES ${ids.map((id,i)=>"('"+id+"','Player"+i+"','Player"+i+"')").join(",")};
  `);
  for (const name of ["202612250012_clubs","202612250013_arenas","202701010009_club_events"]) {
    sql(readFileSync("supabase/migrations/"+name+".sql","utf8"));
  }
  const [home,away]=[randomUUID(),randomUUID()];
  sql(`INSERT INTO clubs(id,owner_id,name) VALUES ('${home}','${ids[0]}','Knights'),('${away}','${ids[2]}','Rooks');
    INSERT INTO club_members(club_id,user_id) VALUES ${ids.slice(0,4).map((id,i)=>"('"+(i<2?home:away)+"','"+id+"')").join(",")};`);
  const call=(i,expr)=>sql("SET ROLE authenticated; SET test.uid='"+ids[i]+"';SELECT "+expr);
  const create=(i,opponent)=>call(i,"club_arena_create('"+home+"',"+(opponent?"'"+opponent+"'":"NULL")+",'Friday Blitz',10,60)");
  const step=(i,id,action="view")=>JSON.parse(call(i,"arena_step('"+action+"','"+id+"')"));
  assert.throws(()=>create(1,null),/owner/);
  assert.throws(()=>create(0,home),/another club/);
  const internal=create(0,null);
  assert.throws(()=>step(2,internal,"join"),/unavailable/);
  assert.equal(step(1,internal,"join").joined,true);
  assert.equal(call(2,"count(*) FROM club_events('"+home+"')"),"0");
  sql("UPDATE arenas SET starts_at=now()-interval '2 hours',ends_at=now()-interval '1 hour'");
  const publicId=JSON.parse(call(4,"arena_step('create',NULL,'Public',10,60)")).id;
  assert.equal(step(1,publicId,"join").joined,true);
  assert.equal(call(4,"id FROM arena_list()"),publicId);
  console.log("PASS members-only entry, owner access and public arena isolation");
  process.env.VITE_SUPABASE_URL="http://127.0.0.1:59998";
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY="test";
  server=await createServer({cacheDir:"node_modules/.vite-clubs",server:{host:"127.0.0.1",port:5297,strictPort:true}});
  await server.listen();
  browser=await chromium.launch();
  async function open(player) {
    const page=await browser.newPage({viewport:{width:player===null?1280:320,height:700}});
    if(player!==null) await page.addInitScript(id=>localStorage.setItem("sb-127-auth-token",JSON.stringify({
      user:{id,user_metadata:{},email:"test@example.invalid"},access_token:"fake",refresh_token:"fake",expires_at:4102444800,
    })),ids[player]);
    await page.route("http://127.0.0.1:59998/**",route=>{
      const req=route.request();
      const rpc=req.url().split("/rpc/")[1];
      const p=req.postDataJSON?.()||{};
      let json=[];
      if(rpc==="club_directory") json=JSON.parse(call(player,"json_agg(c) FROM club_directory() c"));
      if(rpc==="club_room") json=JSON.parse(call(player,"club_room('"+home+"')"));
      if(rpc==="club_events") json=JSON.parse(call(player,"coalesce(json_agg(c),'[]') FROM club_events('"+home+"') c"));
      if(rpc==="club_arena_create") {
        assert.equal(p.p_opponent,away);
        json=create(player,p.p_opponent);
      }
      if(rpc==="arena_step") json=step(player,p.p_arena,p.p_action);
      return route.fulfill({json});
    });
    await page.goto("http://127.0.0.1:5297/community");
    return page;
  }
  const phone=await open(0);
  await phone.getByRole("button",{name:"Open club"}).click({timeout:10000});
  await phone.getByText("Create club event").click();
  const panel=phone.getByRole("region",{name:"Club events"});
  await panel.getByLabel("Event name").fill("Friday Blitz");
  await panel.getByLabel("Format").selectOption("battle");
  await panel.getByLabel("Opposing club").selectOption(away);
  assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth));
  await panel.getByText("Start event").click();
  const scores=phone.getByRole("region",{name:"Team scores"});
  await expect(scores).toContainText("Knights");
  const id=phone.url().split("/").pop();
  assert.equal(call(2,"id FROM club_events('"+away+"')"),id);
  assert.throws(()=>step(4,id,"join"),/unavailable/);
  assert.equal(call(4,"id FROM arena_list()"),publicId);
  sql("UPDATE arenas SET starts_at=now()-interval '1 minute' WHERE id='"+id+"'");
  step(1,id,"join");
  assert.equal(sql("SELECT count(*) FROM arena_games"),"0");
  step(2,id,"join");
  step(3,id,"join");
  assert.equal(sql("SELECT count(*) FROM arena_games"),"2");
  sql(`UPDATE games SET status='finished', result=CASE
    WHEN '${ids[0]}'=white_id THEN '1-0' WHEN '${ids[0]}'=black_id THEN '0-1' ELSE '1/2-1/2' END;
    UPDATE arenas SET ends_at=now() WHERE id='${id}'`);
  assert.deepEqual(step(3,id).teams.map(t=>t.points),[3,1]);
  await phone.goto("http://127.0.0.1:5297/community/arena/"+id);
  await expect(scores).toContainText("3 pts");
  await expect(scores).toContainText("1 pt");
  assert.ok(await scores.evaluate(el=>el.scrollWidth<=el.clientWidth));
  sql("DELETE FROM club_members WHERE user_id='"+ids[1]+"'");
  assert.throws(()=>step(1,id),/unavailable/);
  assert.deepEqual(step(2,id).teams.map(t=>t.points),[3,1]);
  console.log("PASS cross-club pairing, 3-1 result, mobile scoreboard and membership removal");
} finally {
  await browser?.close();
  await server?.close();
  if(db) run("pg_ctl",["-D",dir,"-m","fast","-w","stop"]);
  rmSync(root,{recursive:true,force:true});
}

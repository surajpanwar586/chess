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
const gameId = randomUUID();
const start = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const arg = value => value == null ? "null" : "'" + String(value).replaceAll("'","''") + "'";
function rpc(player, name, body) {
  const params = name === "library_manage" ? ["p_actor","p_action","p_collection","p_kind","p_value"] : ["p_collection","p_token"];
  assert.ok(["library_manage","library_read"].includes(name));
  const role = player == null ? "set role anon;" : "set role authenticated;set test.uid="+arg(ids[player])+";";
  const result = sql(role+"select public."+name+"("+params.map(key=>arg(body[key])).join(",")+");");
  return result ? JSON.parse(result) : null;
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
    create function auth.uid() returns uuid language sql as $$select current_setting('test.uid',true)::uuid$$;
    create table public.puzzles(id text primary key,rating int,fen text,moves text);
    insert into public.puzzles values('abc12',885,'${start}','e2e4');
    create table public.games(id uuid primary key,white_id uuid,black_id uuid,status text,
      result text,fen text,pgn text,move_number integer);
    insert into public.games values('${gameId}','${ids[0]}','${ids[1]}','finished','1-0',
      'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
      E'[White "Private Name"]\\n\\n1. e4 {secret note} 1-0',1);
  ` + readFileSync("supabase/migrations/202701010001_study_collections.sql","utf8"));
  const manage = (player,action,collection,kind,value) => rpc(player,"library_manage",{
    p_actor:ids[player],p_action:action,p_collection:collection,p_kind:kind,p_value:value,
  });
  const read = (player,id,token) => rpc(player,"library_read",{p_collection:id,p_token:token});
  const id = manage(0,"create",null,null,"Only me").id;
  assert.equal(sql("select has_table_privilege('authenticated','chess_library.collections','select')"),"f");
  assert.throws(()=>manage(null,"list"),/permission denied/);
  assert.throws(()=>rpc(1,"library_manage",{p_actor:ids[0],p_action:"list"}),/Sign in again/);
  assert.throws(()=>manage(1,"share",id),/unavailable/);
  assert.throws(()=>manage(1,"delete",id),/unavailable/);
  assert.equal(read(null,id),null);
  assert.equal(read(1,id),null);
  assert.equal(read(null,null,id),null);
  const foreign = manage(2,"create",null,null,"Other").id;
  assert.throws(()=>manage(2,"add",foreign,"game",gameId),/Game unavailable/);
  assert.throws(()=>manage(0,"add",id,"master","master-159"),/Invalid game/);
  assert.throws(()=>manage(0,"add",id,"puzzle","bad"),/Puzzle unavailable/);
  manage(0,"add",id,"game",gameId);
  manage(0,"add",id,"game",gameId);
  manage(0,"add",id,"puzzle","abc12");
  manage(0,"share",id);
  const token = read(0,id).token;
  const shared = read(null,null,token);
  assert.equal(shared.items.length,2);
  assert.equal(shared.token,null);
  assert.doesNotMatch(JSON.stringify(shared),/Private Name|secret note|e2e4|white_id|black_id/);
  assert.equal(shared.items.find(x=>x.kind==="game").data.pgn,"1. e4  1-0");
  manage(0,"private",id);
  manage(0,"share",id);
  assert.equal(read(1,null,token),null);
  assert.notEqual(read(0,id).token,token);
  manage(0,"remove",id,null,shared.items[0].id);
  assert.equal(read(0,id).items.length,1);
  manage(0,"delete",id);
  assert.equal(read(0,id),null);
  console.log("PASS owner, guest, duplicate, nonparticipant, redaction, removal and link rotation");
  process.env.VITE_SUPABASE_URL="http://127.0.0.1:59998";
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY="test";
  server=await createServer({server:{host:"127.0.0.1",port:5288,strictPort:true}});
  await server.listen();
  browser=await chromium.launch();
  const [owner,friend]=await Promise.all([0,null].map(async player=>{
    const page=await browser.newPage({viewport:{width:player===null?320:1280,height:900}});
    page.setDefaultTimeout(10000);
    page.on("pageerror",e=>console.error(e.message));
    if(player===0) await page.addInitScript(id=>localStorage.setItem("sb-127-auth-token",JSON.stringify({
      user:{id,user_metadata:{},email:"test@example.invalid"},access_token:"fake",refresh_token:"fake",expires_at:4102444800,
    })),ids[player]);
    await page.route("http://127.0.0.1:59998/**",route=>{
      const req=route.request();
      const name=new URL(req.url()).pathname.split("/").pop();
      if(name==="puzzle-play"){
        const body=req.postDataJSON();
        if(body.action==="next") return route.fulfill({json:{id:"abc12",fen:start,rating:885,playerRating:100}});
        assert.equal(body.account,null);
        return route.fulfill({json:{correct:body.move==="e2e4",solved:true}});
      }
      if(!["library_manage","library_read"].includes(name))return route.fulfill({json:[]});
      const result=rpc(player,name,req.postDataJSON());
      return route.fulfill({contentType:"application/json",body:JSON.stringify(result)});
    });
    return page;
  }));
  const rootURL="http://127.0.0.1:5288";
  const click=(page,name)=>page.getByRole("button",{name,exact:true}).click();
  await owner.goto(rootURL+"/archive");
  await owner.locator(".gh-game").first().click();
  await click(owner,"Save to library");
  await owner.getByLabel("Collection name").fill("Endgame club");
  await click(owner,"Save");
  await expect(owner.getByText(/Saved to Endgame club/)).toBeVisible();
  await owner.goto(rootURL+"/puzzles");
  await click(owner,"Save to library");
  await owner.getByLabel("Choose collection").selectOption({label:"Endgame club · Private"});
  await click(owner,"Save");
  await owner.getByRole("link",{name:"Open library"}).click();
  await owner.getByRole("link",{name:/Endgame club/}).click();
  const ownerURL=owner.url();
  await friend.goto(ownerURL);
  await expect(friend.getByText("Sign in to save games and puzzles.")).toBeVisible();
  owner.once("dialog",d=>d.accept());
  await click(owner,"Create share link");
  const url=await owner.getByLabel("Share link").inputValue();
  await friend.goto(url);
  await expect(friend.locator(".lib-open")).toHaveCount(2);
  await expect(friend.getByText("Remove",{exact:true})).toHaveCount(0);
  assert.ok(await friend.evaluate(()=>document.documentElement.scrollWidth<=320));
  await friend.getByRole("button",{name:/Replay game/}).click();
  await click(friend,"Next");
  await expect(friend.locator(".gh-detail > p")).toContainText("1 /");
  await click(friend,"Back to collection");
  await friend.getByRole("button",{name:/Puzzle #abc12/}).click();
  for(const sq of ["e2","e4"]) await friend.locator('[data-square="'+sq+'"]').click();
  await expect(friend.getByText("Solved! Well played.")).toBeVisible();
  await click(owner,"Revoke link");
  await expect(owner.getByText("Create share link")).toBeVisible();
  await friend.reload();
  await expect(friend.getByRole("alert")).toContainText("unavailable");
  console.log("PASS private saves, two browsers, phone layout, shared replay, unrated puzzle and revocation");
} finally {
  await browser?.close();
  await server?.close();
  if(db) run("pg_ctl",["-D",dir,"-m","fast","-w","stop"]);
  rmSync(root,{recursive:true,force:true});
}



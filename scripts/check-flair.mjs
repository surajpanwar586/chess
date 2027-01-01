// Local integration check. Requires PostgreSQL 17 binaries on PATH and Playwright Chromium.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";

const root = mkdtempSync(join(tmpdir(), "flair-test-"));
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
    CREATE ROLE service_role;
    CREATE TABLE auth.users(id uuid PRIMARY KEY);
    CREATE TABLE public.profiles(id uuid PRIMARY KEY,username text,display_name text);
    CREATE TABLE public.games(id uuid PRIMARY KEY,white_id uuid,black_id uuid,status text,updated_at timestamptz);
    CREATE TABLE public.message_blocks(owner_id uuid,blocked_id uuid);
    INSERT INTO auth.users VALUES ${ids.map(id=>"('"+id+"')").join(",")};
    INSERT INTO public.profiles VALUES ${ids.map((id,i)=>"('"+id+"','Player"+i+"','Player"+i+"')").join(",")};
    INSERT INTO public.games VALUES ('${ids[3]}','${ids[0]}','${ids[1]}','active',now());
    CREATE PUBLICATION supabase_realtime;
  `);
  sql(readFileSync("supabase/migrations/202612250010_game_chat.sql","utf8"));
  sql(readFileSync("supabase/migrations/202701010007_flair_emotes.sql","utf8"));
  const asUser=i=>i===null?"SET ROLE anon;":"SET ROLE authenticated;SET test.uid='"+ids[i]+"';";
  const quote=x=>x==null?"NULL":"'"+String(x).replaceAll("'","''")+"'";
  const flair=(i,code,id=ids[i])=>sql(asUser(i)+"SELECT public.set_player_flair("+quote(id)+","+quote(code)+");");
  const chat=(i,action,phrase)=>JSON.parse(sql(asUser(i)+"SELECT public.game_chat("+quote(ids[3])+","+quote(action)+","+quote(phrase)+");"));
  const messages=i=>JSON.parse(sql(asUser(i)+"SELECT coalesce(json_agg(t),'[]') FROM (SELECT id,mine,phrase,sent_at FROM public.game_messages ORDER BY sent_at DESC LIMIT 4)t;"));
  assert.throws(()=>flair(null,"fort",ids[1]),/permission denied/);
  assert.throws(()=>flair(0,"fort",ids[1]),/Sign in/);
  assert.throws(()=>flair(0,"unknown"),/violates check/);
  assert.equal(chat(2,"send",":wow:").status,"unavailable");
  assert.equal(chat(0,"send",":unknown:").status,"invalid");
  assert.equal(chat(0,"send","Good luck!").status,"sent");
  assert.equal(chat(0,"send",":cheer:").status,"wait");
  assert.equal(messages(2).length,0);
  sql("INSERT INTO public.message_blocks VALUES ('"+ids[0]+"','"+ids[1]+"');");
  assert.equal(chat(1,"send",":cheer:").status,"blocked");
  sql("TRUNCATE public.message_blocks,public.game_messages,public.game_chat_settings;");
  console.log("PASS ownership, preset validation, existing phrases, cooldown, spectator and block checks");
  process.env.VITE_SUPABASE_URL="http://127.0.0.1:59998";
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY="test";
  server=await createServer({cacheDir:"node_modules/.vite-flair",server:{host:"127.0.0.1",port:5295,strictPort:true}});
  await server.listen();
  browser=await chromium.launch();
  async function open(player) {
    const page=await browser.newPage({viewport:{width:player===null?1280:320,height:700}});
    if(player!==null) await page.addInitScript(id=>localStorage.setItem("sb-127-auth-token",JSON.stringify({
      user:{id,user_metadata:{},email:"test@example.invalid"},access_token:"fake",refresh_token:"fake",expires_at:4102444800,
    })),ids[player]);
    await page.route("http://127.0.0.1:59998/**",route=>{
      const req=route.request();
      if(req.url().endsWith("/rpc/set_player_flair")) {
        const p=req.postDataJSON();
        flair(player,p.p_flair,p.p_player);
        return route.fulfill({status:204});
      }
      if(req.url().includes("/rest/v1/profiles?")){
        const profiles=JSON.parse(sql("SELECT json_agg(p) FROM public.profiles p;"));
        return route.fulfill({json:req.url().includes("id=in") ? profiles : profiles.find(p=>p.id===ids[player])});
      }
      if(req.url().endsWith("/rpc/game_chat")){
        const p=req.postDataJSON();
        return route.fulfill({json:chat(player,p.p_action,p.p_phrase)});
      }
      if(req.url().includes("/rest/v1/game_messages?")) return route.fulfill({json:messages(player)});
      return route.fulfill({json:[]});
    });
    await page.goto("http://127.0.0.1:5295/profile");
    return page;
  }
  const phone=await open(0);
  const click=name=>phone.getByRole("button",{name,exact:true}).click({timeout:10000});
  await click("Comet");
  await expect(phone.getByText("Flair saved.")).toBeVisible();
  await phone.reload();
  await expect(phone.locator(".profile-identity").getByRole("img",{name:"Comet flair"})).toBeVisible();
  await click("None");
  await expect(phone.getByText("Flair removed.")).toBeVisible();
  await expect(phone.locator(".profile-identity .player-flair")).toHaveCount(0);
  flair(1,"bloom");
  assert.equal(chat(1,"send",":grin:").status,"sent");
  await phone.evaluate(async ids=>{
    const {mount}=await import("/scripts/flair-test.jsx");
    const panel=document.createElement("div");
    panel.className="friend-panel";
    panel.style.width="280px";
    document.body.prepend(panel);
    mount(panel,ids);
  },ids);
  const log=phone.locator(".game-chat-log");
  await expect(log.getByRole("img",{name:"Grin"})).toBeVisible();
  await expect(log.getByRole("img",{name:"Bloom flair"})).toBeVisible();
  await expect(log).toContainText("Player1");
  await click("Send Wow");
  await expect(log.getByRole("img",{name:"Wow"})).toBeVisible();
  assert.equal(messages(1)[0].phrase,":wow:");
  await expect(phone.getByRole("button",{name:"Send Cheer"})).toBeDisabled();
  assert.ok(await phone.locator(".emote-bar").evaluate(el=>el.scrollWidth<=el.clientWidth));
  await click("Mute");
  await expect(phone.locator(".game-chat .game-emote")).toHaveCount(0);
  sql("UPDATE public.game_chat_settings SET last_sent_at=null;");
  assert.equal(chat(1,"send",":focus:").status,"sent");
  assert.equal(messages(0).length,2);
  await click("Unmute");
  await expect(log.getByRole("img",{name:"Grin"})).toBeVisible();
  await expect(log.getByRole("img",{name:"Focus"})).toHaveCount(0);
  console.log("PASS mobile profile, persistent flair, clearing, chat names, emotes and mute filtering");
} finally {
  await browser?.close();
  await server?.close();
  if(db) run("pg_ctl",["-D",dir,"-m","fast","-w","stop"]);
  rmSync(root,{recursive:true,force:true});
}

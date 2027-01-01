// Local integration check. Requires PostgreSQL 17 binaries on PATH and Playwright Chromium.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";

const root = mkdtempSync(join(tmpdir(), "chat-test-"));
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
    CREATE TABLE public.friendships(id uuid,requester_id uuid,recipient_id uuid,accepted_at timestamptz);
    INSERT INTO auth.users VALUES ${ids.map(id=>"('"+id+"')").join(",")};
    INSERT INTO public.profiles VALUES ${ids.map((id,i)=>"('"+id+"','Player"+i+"','Player"+i+"')").join(",")};
    INSERT INTO public.games VALUES ('${ids[3]}','${ids[0]}','${ids[1]}','active',now());
    CREATE PUBLICATION supabase_realtime;
  `);
  const migration=name=>readFileSync("supabase/migrations/"+name+".sql","utf8");
  sql(migration("202612250009_private_messages"));
  const moderation=migration("202612260001_player_moderation");
  sql(moderation.slice(0,moderation.indexOf("CREATE FUNCTION public.report_player"))+"COMMIT;");
  sql(readFileSync("supabase/migrations/202612250010_game_chat.sql","utf8"));
  sql(readFileSync("supabase/migrations/202701010007_flair_emotes.sql","utf8"));
  const asUser=i=>i===null?"SET ROLE anon;":"SET ROLE authenticated;SET test.uid='"+ids[i]+"';";
  const quote=x=>x==null?"NULL":"'"+String(x).replaceAll("'","''")+"'";
  sql(migration("202701010010_open_chat"));
  const chat=(i,action,phrase)=>JSON.parse(sql(asUser(i)+"SELECT public.game_chat("+quote(ids[3])+","+quote(action)+","+quote(phrase)+");"));
  const messages=i=>JSON.parse(sql(asUser(i)+"SELECT coalesce(json_agg(t),'[]') FROM (SELECT id,mine,phrase,sent_at,typed FROM public.game_messages ORDER BY sent_at DESC LIMIT 4)t;"));
  const reset=()=>sql("UPDATE public.game_chat_settings SET last_sent_at=null;");
  const send=(i,body)=>chat(i,"type",body).status;
  assert.throws(()=>chat(null,"enable18"),/permission denied/);
  assert.equal(chat(2,"enable18").status,"unavailable");
  assert.equal(send(2,"Hello"),"unavailable");
  assert.equal(send(0,"Hello"),"disabled");
  assert.equal(chat(0,"send","Nice move!").status,"sent");
  assert.equal(chat(0,"enable18").open,false);
  assert.equal(send(0,"Hello"),"disabled");
  assert.equal(chat(1,"enable18").open,true);
  assert.equal(send(0,"Hello"),"wait");
  reset();
  for(const body of ["IdIoT","f.u.c.k","b1tch","https://test.invalid","a@b.net","555 123 4567","kILL yourself","ｉｄｉｏｔ"]) {
    assert.equal(send(0,body),"filtered",body);
  }
  assert.equal(send(0,"   "),"invalid");
  assert.equal(send(0,"x".repeat(161)),"invalid");
  assert.equal(chat(0,"send","arbitrary").status,"invalid");
  assert.equal(send(0,"Great opening"),"sent");
  assert.equal(chat(0,"send",":grin:").status,"wait");
  assert.equal(messages(1)[0].phrase,"Great opening");
  assert.equal(messages(2).length,0);
  assert.equal(chat(1,"report",messages(0)[0].id).status,"invalid");
  assert.equal(chat(0,"report",messages(0)[0].id).status,"invalid");
  chat(1,"mute");
  reset();
  assert.equal(send(0,"Muted test"),"sent");
  assert.equal(messages(1)[0].phrase,"Great opening");
  chat(1,"unmute");
  chat(1,"disable");
  assert.equal(send(0,"Disabled test"),"disabled");
  assert.equal(chat(1,"block").blockedByMe,true);
  assert.equal(send(0,"Blocked test"),"blocked");
  assert.equal(send(1,"Blocked reply"),"blocked");
  assert.equal(chat(0,"send",":grin:").status,"blocked");
  assert.equal(chat(0,"unblock").status,"blocked");
  assert.equal(chat(1,"unblock").status,"ready");
  sql("TRUNCATE game_chat_settings,game_messages;");
  chat(1,"enable18");
  console.log("PASS private age opt-in, filters, cooldown, spectator restrictions, mute, opt-out, block and report ownership");
  process.env.VITE_SUPABASE_URL="http://127.0.0.1:59998";
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY="test";
  server=await createServer({cacheDir:"node_modules/.vite-chat",server:{host:"127.0.0.1",port:5291,strictPort:true}});
  await server.listen();
  browser=await chromium.launch();
  async function open(player) {
    const page=await browser.newPage({viewport:{width:player===null?1280:320,height:700}});
    if(player!==null) await page.addInitScript(id=>localStorage.setItem("sb-127-auth-token",JSON.stringify({
      user:{id,user_metadata:{},email:"test@example.invalid"},access_token:"fake",refresh_token:"fake",expires_at:4102444800,
    })),ids[player]);
    await page.route("http://127.0.0.1:59998/**",route=>{
      const req=route.request();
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
    await page.goto("http://127.0.0.1:5291/profile");
    return page;
  }
  const phone=await open(0);
  const click=name=>phone.getByRole("button",{name,exact:true}).click({timeout:10000});
  phone.on("dialog",d=>d.accept());
  await phone.evaluate(async ids=>{
    const {mount}=await import("/scripts/flair-test.jsx");
    const panel=document.createElement("div");
    panel.className="friend-panel";
    panel.style.width="280px";
    document.body.prepend(panel);
    mount(panel,ids);
  },ids);
  const log=phone.locator(".game-chat-log");
  await phone.getByText("Open chat · 18+").click();
  await click("I’m 18 or older · Enable typed chat");
  const input=phone.getByLabel("Type a message");
  await input.fill("Idiot");
  await click("Send");
  await expect(phone.getByText(/Please rephrase/)).toBeVisible();
  assert.equal(send(1,"Good defense"),"sent");
  await input.fill("Great game");
  await click("Send");
  await expect(log).toContainText("Great game");
  await expect(log).toContainText("Good defense");
  assert.ok(await phone.locator(".typed-chat").evaluate(el=>el.scrollWidth<=el.clientWidth));
  await click("Report");
  await expect(phone.getByText("Message sent for moderator review.")).toBeVisible();
  assert.equal(sql("SELECT m.message_body FROM message_reports m JOIN player_reports p USING(message_id) WHERE p.game_id='"+ids[3]+"'"),"Good defense");
  await click("Block messages");
  await expect(phone.getByText("Messages blocked.")).toBeVisible();
  assert.equal(send(1,"Are you there?"),"blocked");
  await click("Unblock messages");
  await click("Turn off typed chat");
  await expect(input).toHaveCount(0);
  console.log("PASS mobile typed chat, moderation evidence, block and disable");
} finally {
  await browser?.close();
  await server?.close();
  if(db) run("pg_ctl",["-D",dir,"-m","fast","-w","stop"]);
  rmSync(root,{recursive:true,force:true});
}

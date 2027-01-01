// Local integration check. Requires PostgreSQL 17 binaries on PATH and Playwright Chromium.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";

const root = mkdtempSync(join(tmpdir(), "forum-test-"));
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
    CREATE TABLE public.profiles(id uuid primary key,username text);
    CREATE TABLE public.platform_moderators(user_id uuid primary key);
    CREATE TABLE public.play_bans(user_id uuid primary key);
    INSERT INTO public.profiles VALUES ${ids.map((id,i)=>"('"+id+"','Player"+i+"')").join(",")};
    INSERT INTO public.platform_moderators VALUES ('${ids[2]}');
    INSERT INTO public.play_bans VALUES ('${ids[3]}');
  `);
  sql(readFileSync("supabase/migrations/202701010004_forums.sql","utf8"));
  const asUser = i=>i===null?"SET ROLE anon;":"SET ROLE authenticated; SET test.uid='"+ids[i]+"';";
  const call = (i,fn,args)=>sql(asUser(i)+" SELECT public."+fn+"("+args.map(x=>x==null?"NULL":"'"+String(x).replaceAll("'","''")+"'").join(",")+");");
  const read = (i,id=null,queue=false,page=0)=>JSON.parse(call(i,"forum_read",[id,queue,page]));
  const write = (i,action,id,title,body)=>call(i,"forum_write",[action,id,title,body]);
  assert.throws(()=>sql(asUser(1)+"SELECT * FROM public.forum_posts;"),/permission denied/);
  assert.throws(()=>write(null,"topic",null,"Title","Hi"),/permission denied/);
  assert.throws(()=>write(3,"topic",null,"Title","Hi"),/Posting unavailable/);
  assert.throws(()=>read(0,null,true),/Moderator required/);
  const topic=write(0,"topic",null,"Endgame","King opposition");
  const reply=write(1,"reply",topic,null,"Question");
  assert.throws(()=>write(1,"remove",topic),/Moderator required/);
  assert.throws(()=>write(1,"reply",reply,null,"Nested"),/Reply to the topic/);
  write(0,"report",reply,null,"Spam");
  write(0,"report",reply,null,"Spam");
  assert.equal(read(2,null,true).items.length,1);
  assert.equal(read(null,topic).items[1].reasons,null);
  write(2,"dismiss",reply);
  assert.equal(read(2,null,true).items.length,0);
  write(2,"remove",topic);
  assert.throws(()=>read(null,topic),/Topic unavailable/);
  assert.throws(()=>write(1,"reply",topic,null,"Late"),/Post unavailable/);
  assert.equal(read(null).items.length,0);
  console.log("PASS SQL access, ban, report privacy, dismissal, topic removal and hidden replies");

  process.env.VITE_SUPABASE_URL="http://127.0.0.1:59998";
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY="test";
  server=await createServer({cacheDir:"node_modules/.vite-forums",server:{host:"127.0.0.1",port:5291,strictPort:true}});
  await server.listen();
  browser=await chromium.launch();
  async function open(player) {
    const page=await browser.newPage({viewport:{width:320,height:700}});
    if(player!==null) await page.addInitScript(id=>localStorage.setItem("sb-127-auth-token",JSON.stringify({
      user:{id,user_metadata:{},email:"test@example.invalid"},access_token:"fake",refresh_token:"fake",expires_at:4102444800,
    })),ids[player]);
    await page.route("http://127.0.0.1:59998/**",route=>{
      const req=route.request();
      if(!req.url().includes("/rpc/forum_")) return route.fulfill({json:[]});
      const p=req.postDataJSON();
      const result=req.url().endsWith("/forum_read") ? read(player,p.p_topic,p.p_queue,p.p_page)
        : write(player,p.p_action,p.p_id,p.p_title,p.p_body);
      return route.fulfill({json:result});
    });
    await page.goto("http://127.0.0.1:5291/community");
    await page.getByRole("link",{name:/Forums/}).click();
    await expect(page.locator(".forums h2")).toBeVisible();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    return page;
  }
  const click=(page,name)=>page.getByRole("button",{name,exact:true}).click();
  const author=await open(0);
  await click(author,"New topic");
  await author.getByLabel("Topic title").fill("Rook endings");
  await author.getByLabel("Message").fill("Where should I put my rook?");
  await click(author,"Post topic");
  await expect(author.locator("article")).toHaveCount(1);
  const reader=await open(1);
  await reader.getByText("Rook endings").click();
  await click(reader,"Reply");
  await reader.getByLabel("Message").fill("Behind the passed pawn");
  await click(reader,"Post reply");
  await expect(reader.locator("article")).toHaveCount(2);
  await click(author,"Refresh");
  await click(author,"Report");
  await click(author,"Send report");
  await expect(author.getByText("Report sent to moderators.")).toBeVisible();
  const mod=await open(2);
  await click(mod,"Reports");
  await expect(mod.locator("article")).toContainText("Behind the passed pawn");
  await click(mod,"Remove");
  await click(mod,"Confirm removal");
  await expect(mod.getByText("No open reports.")).toBeVisible();
  const guest=await open(null);
  await guest.getByText("Rook endings").click();
  await expect(guest.locator(".forums h2")).toHaveText("Rook endings");
  await expect(guest.locator("article")).toHaveCount(1);
  assert.equal(await guest.getByText("Behind the passed pawn").count(),0);
  console.log("PASS mobile topic, reply, report, moderator removal and public visibility");
} finally {
  await browser?.close();
  await server?.close();
  if(db) run("pg_ctl",["-D",dir,"-m","fast","-w","stop"]);
  rmSync(root,{recursive:true,force:true});
}

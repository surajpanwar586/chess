// Local integration check. Requires PostgreSQL 17 binaries on PATH and Playwright Chromium.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";

const root = mkdtempSync(join(tmpdir(), "blog-test-"));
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
  sql(readFileSync("supabase/migrations/202701010005_blogs.sql","utf8"));
  const asUser = i=>i===null?"SET ROLE anon;":"SET ROLE authenticated; SET test.uid='"+ids[i]+"';";
  const call = (i,fn,args)=>sql(asUser(i)+" SELECT public."+fn+"("+args.map(x=>x==null?"NULL":"'"+String(x).replaceAll("'","''")+"'").join(",")+");");

  const read=(i,id=null,page=0)=>JSON.parse(call(i,"blog_read",[id,page]));
  const publish=(i,title,parts)=>call(i,"blog_publish",[title,JSON.stringify(parts)]);
  const remove=(i,id)=>call(i,"blog_remove",[id]);
  const sections=[{text:"Play for the center."}];
  assert.throws(()=>publish(null,"Opening",sections),/permission denied/);
  assert.throws(()=>publish(3,"Opening",sections),/Publishing unavailable/);
  assert.throws(()=>publish(0,"Opening",[{text:"Diagram",fen:"invalid"}]),/Check the section/);
  assert.throws(()=>publish(0,"Opening",[]),/one to eight/);
  assert.throws(()=>sql(asUser(1)+"SELECT * FROM public.blog_posts;"),/permission denied/);
  const id=publish(0,"Opening",sections);
  assert.equal(read(null,id)[0].removable,false);
  assert.equal(read(0,id)[0].removable,true);
  assert.throws(()=>remove(1,id),/permission denied/);
  remove(2,id);
  assert.equal(read(null,id).length,0);
  for(let i=0;i<5;i++) remove(1,publish(1,"Opening",sections));
  assert.throws(()=>publish(1,"Opening",sections),/five articles/);
  console.log("PASS guest limits, posting ban, malformed sections, removal permissions and rate limit");
  process.env.VITE_SUPABASE_URL="http://127.0.0.1:59998";
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY="test";
  server=await createServer({cacheDir:"node_modules/.vite-blogs",server:{host:"127.0.0.1",port:5293,strictPort:true}});
  await server.listen();
  browser=await chromium.launch();
  async function open(player) {
    const page=await browser.newPage({viewport:{width:player===null?1280:320,height:700}});
    if(player!==null) await page.addInitScript(id=>localStorage.setItem("sb-127-auth-token",JSON.stringify({
      user:{id,user_metadata:{},email:"test@example.invalid"},access_token:"fake",refresh_token:"fake",expires_at:4102444800,
    })),ids[player]);
    await page.route("http://127.0.0.1:59998/**",route=>{
      const req=route.request();
      if(!req.url().includes("/rpc/blog_")) return route.fulfill({json:[]});
      const p=req.postDataJSON();

      const result=req.url().endsWith("/blog_read") ? read(player,p.p_id,p.p_page)
        : req.url().endsWith("/blog_publish") ? publish(player,p.p_title,p.p_sections)
        : remove(player,p.p_id);
      return route.fulfill({json:result});
    });
    await page.goto("http://127.0.0.1:5293/community");
    await page.getByRole("link",{name:/Blogs/}).click();
    await expect(page.locator(".blogs h1")).toBeVisible();
    return page;
  }
  const author=await open(0);
  const click=name=>author.getByRole("button",{name,exact:true}).click();
  await click("Write a post");
  await author.getByLabel("Title",{exact:true}).fill("Italian Game");
  await author.getByLabel("Text",{exact:true}).fill("White's knight attacks e5.");
  const diagram=author.getByLabel(/Diagram moves/);
  await diagram.fill("1. e5");
  await click("Preview");
  await expect(author.getByRole("alert")).toContainText("section 1");
  await diagram.fill("1. e4 e5 2. Nf3");
  await click("Add section");
  await author.getByLabel("Text",{exact:true}).last().fill("A simple endgame.");
  await diagram.last().fill("4k3/8/8/8/8/8/4P3/4K3 w - - 0 1");
  await click("Preview");
  await expect(author.locator(".blog-board")).toHaveCount(2);
  await expect(author.getByAltText("White knight on f3")).toBeVisible();
  assert.equal(read(null).length,0);
  await click("Keep editing");
  await expect(diagram.first()).toHaveValue("1. e4 e5 2. Nf3");
  await click("Preview");
  assert.ok(await author.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await click("Publish post");
  await expect(author.getByText("Remove post")).toBeVisible();
  const guest=await open(null);
  await guest.getByRole("link",{name:"Italian Game"}).click();
  await guest.reload();
  await expect(guest.locator(".blog-board")).toHaveCount(2);
  await expect(guest.getByText("Remove post")).toHaveCount(0);
  await guest.getByRole("link",{name:/Open in Analysis/}).first().click();
  await expect(guest.locator(".study-panel code")).toContainText("5N2");
  await click("Remove post");
  await click("Confirm removal");
  await expect(author.getByText(/No posts yet/)).toBeVisible();
  assert.equal(read(null).length,0);
  console.log("PASS phone author, two diagrams, preview and revision, publishing, guest read, analysis and removal");
} finally {
  await browser?.close();
  await server?.close();
  if(db) run("pg_ctl",["-D",dir,"-m","fast","-w","stop"]);
  rmSync(root,{recursive:true,force:true});
}

// Local integration check. Requires PostgreSQL 17 binaries on PATH and Playwright Chromium.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";

const root = mkdtempSync(join(tmpdir(), "vacation-test-"));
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
    CREATE TABLE public.profiles(id uuid PRIMARY KEY);
    INSERT INTO public.profiles VALUES ${ids.map(id=>"('"+id+"')").join(",")};
    CREATE TABLE public.games(id int PRIMARY KEY,white_id uuid,black_id uuid,
      status text DEFAULT 'active',move_number integer DEFAULT 0,daily_days int,
      created_at timestamptz DEFAULT now(), move_deadline timestamptz,
      white_remaining_ms bigint,black_remaining_ms bigint,last_move_at timestamptz,
      end_reason text,result text,draw_offered_by uuid);
  `);
  const daily=readFileSync("supabase/migrations/202612250015_daily_chess.sql","utf8");
  sql(daily.slice(daily.indexOf("CREATE FUNCTION public.daily_chess_clock"),daily.indexOf("CREATE FUNCTION public.create_daily_invite")));
  sql(daily.slice(daily.indexOf("CREATE FUNCTION public.process_daily_chess"),daily.indexOf("REVOKE ALL ON FUNCTION public.process_daily_chess")));
  sql(`INSERT INTO public.games(id,white_id,black_id,daily_days,move_number,status)
    SELECT i,'${ids[0]}','${ids[1]}',CASE WHEN i=4 THEN NULL ELSE 1 END,
    CASE WHEN i=2 THEN 1 ELSE 0 END,CASE WHEN i=3 THEN 'waiting' ELSE 'active' END
    FROM generate_series(1,5) i;
    ALTER TABLE public.games DISABLE TRIGGER games_set_daily_clock;
    UPDATE public.games SET move_deadline=now()-interval '1 second' WHERE id=5;
    ALTER TABLE public.games ENABLE TRIGGER games_set_daily_clock;
    ALTER TABLE public.games ADD COLUMN baseline timestamptz;
    UPDATE public.games SET baseline=move_deadline WHERE id<>5;`);
  sql(readFileSync("supabase/migrations/202701010003_daily_vacation.sql","utf8"));
  function rpc(i,days) {
    assert.ok(Number.isInteger(days));
    return JSON.parse(sql("SET ROLE authenticated;SET test.uid='"+ids[i]+"';SELECT public.daily_vacation("+days+");"));
  }
  assert.throws(()=>sql("SET ROLE anon; SELECT public.daily_vacation(1);"),/permission denied/);
  assert.throws(()=>sql("SET ROLE authenticated; SELECT * FROM chess_vacation.bookings;"),/permission denied/);
  assert.throws(()=>rpc(0,-1),/Invalid vacation/);
  assert.equal(rpc(0,0).remaining,7);
  assert.equal(rpc(0,2).remaining,5);
  assert.throws(()=>rpc(0,1),/already active/);
  assert.equal(rpc(1,0).remaining,7);
  const check = (id,condition) => assert.equal(sql("SELECT ("+condition+") FROM public.games WHERE id="+id),"t",condition);
  check(1,"move_deadline=baseline+interval '48 hours' AND daily_paused_until>now()");
  check(2,"move_deadline=baseline AND daily_paused_until IS NULL");
  check(3,"move_deadline IS NULL");
  check(4,"daily_paused_until IS NULL");
  assert.equal(sql("SELECT public.process_daily_chess();"),"1");
  check(5,"end_reason='daily_timeout' AND result='0-1'");
  sql("UPDATE public.games SET result=null WHERE id=1;");
  check(1,"move_deadline=baseline+interval '48 hours'");
  sql("UPDATE public.games SET status='active' WHERE id=3; UPDATE public.games SET move_number=move_number+1 WHERE id IN(1,2);");
  check(1,"daily_paused_until IS NULL AND move_deadline<now()+interval '25 hours'");
  for(const id of [2,3]) check(id,"move_deadline=daily_paused_until+interval '24 hours'");
  sql("UPDATE chess_vacation.bookings SET resumes=now()-interval '1 day';");
  assert.throws(()=>rpc(0,6),/Not enough/);
  sql("UPDATE chess_vacation.bookings SET booked_year=booked_year-1;");
  assert.equal(rpc(0,0).remaining,7);
  console.log("PASS quota, permissions, expiry, duplicate booking, join during vacation, new turns, normal clocks and year reset");
  process.env.VITE_SUPABASE_URL="http://127.0.0.1:59998";
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY="test";
  server=await createServer({server:{host:"127.0.0.1",port:5288,strictPort:true}});
  await server.listen();
  browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:360,height:800}});
  page.setDefaultTimeout(10000);
  await page.addInitScript(id=>localStorage.setItem("sb-127-auth-token",JSON.stringify({
    user:{id,user_metadata:{},email:"test@example.invalid"},access_token:"fake",refresh_token:"fake",expires_at:4102444800,
  })),ids[1]);
  await page.route("http://127.0.0.1:59998/**",route=>{
    const req=route.request();
    if(req.url().endsWith("/rpc/daily_vacation")) return route.fulfill({json:rpc(1,req.postDataJSON().p_days)});
    if(req.url().includes("/rest/v1/games?")) return route.fulfill({json:[JSON.parse(sql("SELECT to_jsonb(g)||jsonb_build_object('id',id::text) FROM public.games g WHERE id=1;"))]});
    return route.fulfill({json:[]});
  });
  await page.goto("http://127.0.0.1:5288/play/daily");
  const start=page.getByRole("button",{name:"Start vacation"});
  await page.getByLabel("Vacation length").selectOption("3");
  page.once("dialog",d=>d.dismiss());
  await start.click();
  assert.equal(rpc(1,0).remaining,7);
  page.once("dialog",d=>d.accept());
  await start.click();
  await expect(page.getByText("4 of 7 days left")).toBeVisible();
  await expect(page.getByText(/Clock paused until/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Vacation active until/)).toBeVisible();
  await expect(start).toHaveCount(0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log("PASS mobile cancellation, confirmation, balance, protected turn and reload");
} finally {
  await browser?.close();
  await server?.close();
  if(db) run("pg_ctl",["-D",dir,"-m","fast","-w","stop"]);
  rmSync(root,{recursive:true,force:true});
}

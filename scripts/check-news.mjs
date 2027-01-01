// Local integration check. Requires PostgreSQL 17 binaries on PATH and Playwright Chromium.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

const root = mkdtempSync(join(tmpdir(), "news-test-"));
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
let db;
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
    CREATE TABLE public.profiles(id uuid primary key,username text,display_name text,bio text,country text,flair text);
    CREATE TABLE public.platform_moderators(user_id uuid primary key);
    CREATE TABLE public.lesson_admins(user_id uuid primary key);
    CREATE TABLE public.play_bans(user_id uuid primary key);
    CREATE TABLE public.player_ratings(user_id uuid,pool text,rating numeric,games_played int);
    INSERT INTO profiles(id,username) VALUES ('${ids[0]}','editor'),('${ids[1]}','rook');
    INSERT INTO lesson_admins VALUES ('${ids[0]}'),('${ids[1]}');
    INSERT INTO platform_moderators VALUES ('${ids[0]}');
    INSERT INTO player_ratings VALUES ('${ids[1]}','bullet',130,10),('${ids[1]}','rapid',120,9);
    ${readFileSync("supabase/migrations/202701010011_chess_news.sql","utf8")}
    SET ROLE authenticated;
    SET test.uid='${ids[1]}';
    DO $$ BEGIN
      ASSERT NOT public.can_publish_news();
      BEGIN
        PERFORM public.edit_chess_news('publish',NULL,'Unauthorized','This should fail');
        RAISE EXCEPTION 'unexpected publish';
      EXCEPTION WHEN insufficient_privilege THEN NULL; END;
      BEGIN
        INSERT INTO chess_news(title,body) VALUES ('Unauthorized','This should fail');
        RAISE EXCEPTION 'unexpected direct insert';
      EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    END $$;
    SET test.uid='${ids[0]}';
    DO $$ BEGIN
      ASSERT public.can_publish_news();
      BEGIN
        PERFORM public.edit_chess_news('publish',NULL,'Bad','too short');
        RAISE EXCEPTION 'unexpected short post';
      EXCEPTION WHEN check_violation THEN NULL; END;
      PERFORM public.edit_chess_news('publish',NULL,'Test title','Tournament opens tomorrow.');
    END $$;
    SET ROLE anon;
    DO $$ BEGIN
      ASSERT (SELECT count(id) FROM chess_news WHERE title='Test title')=1;
      ASSERT NOT has_function_privilege('anon','public.edit_chess_news(text,uuid,text,text)','execute');
      ASSERT NOT has_column_privilege('anon','public.chess_news','author_id','select');
      ASSERT (public.chess_player_card('ROOK')->'ratings'->'bullet'->>'rating')::numeric=130;
      ASSERT NOT (public.chess_player_card('rook')->'ratings' ? 'rapid');
      ASSERT public.chess_player_card('unknown') IS NULL;
    END $$;
    SET ROLE authenticated;
    SELECT public.edit_chess_news('withdraw',(SELECT id FROM chess_news));
    SET ROLE anon;
    DO $$ BEGIN ASSERT (SELECT count(id) FROM chess_news)=0; END $$;
    RESET ROLE;
    INSERT INTO play_bans VALUES ('${ids[0]}');
    SET ROLE authenticated;
    DO $$ BEGIN ASSERT NOT public.can_publish_news(); END $$;
  `);
  console.log("PASS news admin publish and withdrawal, public read, denied writes, player thresholds and bans");
} finally {
  if(db) run("pg_ctl",["-D",dir,"-m","fast","-w","stop"]);
  rmSync(root,{recursive:true,force:true});
}

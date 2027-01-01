// Local integration check. Requires PostgreSQL 17 binaries on PATH and Playwright Chromium.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

const root = mkdtempSync(join(tmpdir(), "events-test-"));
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
    CREATE TABLE public.arenas(id uuid,home_club uuid,title text,starts_at timestamptz,ends_at timestamptz);
    CREATE TABLE public.arena_games(arena_id uuid,game_id uuid,closed_at timestamptz);
    CREATE TABLE public.swiss_events(id uuid,round_no int,title text,finished_at timestamptz);
    CREATE TABLE public.swiss_boards(event_id uuid,round_no int,game_id uuid);
    CREATE TABLE public.daily_boards(cup bigint,round_no int,game uuid);
    CREATE TABLE public.daily_cups(id bigint,stage int);
    CREATE TABLE public.spectator_games(id uuid,status text,updated_at timestamptz,white_name text,black_name text,move_number int);
    INSERT INTO spectator_games SELECT id,'active',now(),'White','Black',0 FROM unnest(ARRAY[${ids.map(id=>"'"+id+"'::uuid").join(",")}]) ids(id);
    INSERT INTO arenas VALUES ('${ids[0]}',null,'Arena',now()-interval '10 minutes',now()+interval '10 minutes'),
      ('${ids[1]}',gen_random_uuid(),'Club',now()-interval '5 minutes',now()+interval '5 minutes');
    INSERT INTO arena_games SELECT id,id,null FROM arenas;
    INSERT INTO swiss_events VALUES ('${ids[2]}',1,'Swiss',null);
    INSERT INTO swiss_boards VALUES ('${ids[2]}',1,'${ids[2]}');
    INSERT INTO daily_cups VALUES (1,2);
    INSERT INTO daily_boards VALUES (1,2,'${ids[3]}');
    ${readFileSync("supabase/migrations/202701010012_event_broadcasts.sql","utf8")}
    SET ROLE anon;
    DO $$ BEGIN
      ASSERT (SELECT count(*) FROM live_event_boards())=3;
      ASSERT NOT EXISTS(SELECT FROM live_event_boards() WHERE event_title='Club');
      ASSERT NOT has_function_privilege('anon','public.manage_broadcast(text,uuid,text,text,int,boolean)','execute');
    END $$;
    RESET ROLE;
    UPDATE spectator_games SET status='finished' WHERE id='${ids[2]}';
    UPDATE spectator_games SET move_number=2 WHERE id='${ids[0]}';
    SET ROLE authenticated;
    SET test.uid='${ids[1]}';
    DO $$ BEGIN
      ASSERT (SELECT count(*) FROM live_event_boards())=2;
      ASSERT (SELECT move_number FROM live_event_boards() WHERE format_name='Arena')=2;
      BEGIN
        PERFORM manage_broadcast('list',NULL,'Sample','test0000000',1,true);
        RAISE EXCEPTION 'Non-admin published';
      EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    END $$;
    SET test.uid='${ids[0]}';
    DO $$ BEGIN
      BEGIN
        PERFORM manage_broadcast('list',NULL,'Sample','test0000000',1,false);
        RAISE EXCEPTION 'Permission ignored';
      EXCEPTION WHEN raise_exception THEN ASSERT SQLERRM='Invalid broadcast request'; END;
      BEGIN
        PERFORM manage_broadcast('list',NULL,'Sample','https://bad',1,true);
        RAISE EXCEPTION 'URL accepted';
      EXCEPTION WHEN check_violation THEN NULL; END;
      PERFORM manage_broadcast('list',NULL,'Sample','test0000000',1,true);
    END $$;
    SET ROLE anon;
    DO $$ BEGIN ASSERT (SELECT count(id) FROM chess_broadcasts)=1; END $$;
    SET ROLE authenticated;
    SELECT manage_broadcast('end',(SELECT id FROM chess_broadcasts));
    SET ROLE anon;
    DO $$ BEGIN ASSERT (SELECT count(id) FROM chess_broadcasts)=0; END $$;
  `);
  console.log("PASS event boards, club exclusion, updates, guest access, stream permissions and withdrawal");
} finally {
  if(db) run("pg_ctl",["-D",dir,"-m","fast","-w","stop"]);
  rmSync(root,{recursive:true,force:true});
}

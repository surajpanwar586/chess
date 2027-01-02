// Replay the migration chain against a fresh, loopback-only PostgreSQL cluster.
// Auth, Storage, Realtime and scheduling are interfaces only. No live jobs run.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { randomUUID, randomInt } from "node:crypto";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";

const parent = resolve(tmpdir());
const root = mkdtempSync(join(parent, "chess-schema-"));
const db = join(root, "db");
const port = String(randomInt(50000, 64000));
const env = { ...process.env, PGPASSWORD: randomUUID() };
for (const name of ["PGSERVICE", "PGOPTIONS", "PGHOSTADDR", "PGSERVICEFILE"]) delete env[name];
const run = (bin, args, input) => execFileSync(bin, args, {
  input, env, windowsHide: true, timeout: 60000, encoding: "utf8",
  stdio: bin === "pg_ctl" ? "ignore" : ["pipe", "pipe", "pipe"],
});
const sql = input => run("psql", ["-X", "-qAt", "-h", "127.0.0.1", "-p", port,
  "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1"], input).trim();
let started = false;
try {
  const pw = join(root, "pw");
  writeFileSync(pw, env.PGPASSWORD, { mode: 0o600 });
  run("initdb", ["-D", db, "-U", "postgres", "-A", "scram-sha-256", "--pwfile=" + pw,
    "--no-sync", "--locale=C", "-E", "UTF8"]);
  run("pg_ctl", ["-D", db, "-l", join(root, "pg.log"), "-o",
    "-h 127.0.0.1 -p " + port + " -c wal_level=logical", "-w", "start"]);
  started = true;
  sql(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE SCHEMA storage;
    CREATE SCHEMA extensions;
    CREATE SCHEMA realtime;
    CREATE TABLE realtime.messages(extension text);
    ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;
    CREATE FUNCTION realtime.topic() RETURNS text LANGUAGE sql AS $$SELECT NULL::text$$;
    CREATE TABLE auth.users(id uuid primary key, email text, raw_user_meta_data jsonb);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT NULL::uuid$$;
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$SELECT '{}'::jsonb$$;
    CREATE TABLE storage.buckets(id text primary key, name text, public boolean,
      file_size_limit bigint, allowed_mime_types text[]);
    CREATE TABLE storage.objects(id uuid, bucket_id text, name text, owner uuid, owner_id text);
    CREATE FUNCTION storage.foldername(text) RETURNS text[] LANGUAGE sql AS $$SELECT string_to_array($1,'/')$$;
    CREATE PUBLICATION supabase_realtime;
    CREATE SCHEMA cron;
    CREATE TABLE cron.job(jobid bigserial primary key, jobname text unique, schedule text, command text, active boolean default true);
    CREATE FUNCTION cron.schedule(text,text,text) RETURNS bigint LANGUAGE sql AS $$
      INSERT INTO cron.job(jobname,schedule,command) VALUES($1,$2,$3) RETURNING jobid$$;
    CREATE FUNCTION cron.alter_job(bigint, active boolean) RETURNS void LANGUAGE sql AS $$
      UPDATE cron.job SET active=$2 WHERE jobid=$1$$;
  `);
  const folder = "supabase/migrations";
  const files = readdirSync(folder).filter(f => f.endsWith(".sql")).sort();
  const batch = files.map(file => {
    const migration = readFileSync(join(folder, file), "utf8").replace(/^\uFEFF/, "");
    return "\\echo FILE " + file + "\n" +
      migration.replace(/CREATE EXTENSION IF NOT EXISTS pg_cron\s+WITH SCHEMA pg_catalog;/i, "");
  });
  try {
    sql(batch.join("\n"));
  } catch (err) {
    const file = err.stdout?.split("FILE ").at(-1).split("\n")[0];
    throw new Error(file + " failed. " + err.stderr?.slice(-600));
  }
  console.log("Replayed", files.length, "migrations. Scheduler definitions only.");
  sql("SET chess.disposable='yes';\n" + readFileSync("scripts/check-clock-database.sql", "utf8"));
  console.log("Clock start, increment, expiry, late move, material and repeated cleanup passed.");
  console.log(sql("SELECT jobname,active FROM cron.job ORDER BY jobname"));
  if (process.argv.includes("--inventory")) console.log(sql(readFileSync("scripts/schema-inventory.sql","utf8")));
} finally {
  if (started) run("pg_ctl", ["-D", db, "-m", "fast", "-w", "stop"]);
  if (dirname(root) === parent && root.startsWith(join(parent, "chess-schema-"))) {
    rmSync(root, { recursive: true, force: true });
  }
}

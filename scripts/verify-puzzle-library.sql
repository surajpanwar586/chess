-- Run only in the disposable PostgreSQL cluster in check-puzzle-battle.mjs.
begin;
alter table public.puzzles add column themes text default 'mateIn2';
update public.puzzles set themes='mate fork' where id='1';
create table public.daily_puzzles(puzzle_day date,puzzle_id text);
insert into public.daily_puzzles
  select (now() at time zone 'Asia/Kolkata')::date+n,'1' from generate_series(-24,1) n;
create table public.puzzle_ratings(user_id uuid,rating int);
create table public.puzzle_results(user_id uuid,puzzle_id text,correct boolean,created_at timestamptz default now());
insert into public.puzzle_results values
 ('00000000-0000-4000-8000-000000000001','1',false),
 ('00000000-0000-4000-8000-000000000001','2',true),
 ('00000000-0000-4000-8000-000000000002','3',false);
create or replace function auth.uid() returns uuid language sql as $$select current_setting('test.uid',true)::uuid$$;
\i supabase/migrations/202612310002_puzzle_library.sql
set local role anon;
do $$
declare
  rows jsonb:=public.puzzle_library('archive');
  p jsonb:=public.puzzle_library('custom',0,901,901,'fork');
begin
  assert jsonb_array_length(rows)=21;
  assert (rows->0->>'date')::date=(now() at time zone 'Asia/Kolkata')::date-1;
  assert jsonb_array_length(public.puzzle_library('archive',20))=4;
  assert p->>'id'='1' and not (p ? 'moves') and p->>'rated'='false';
  assert public.puzzle_library('custom',0,902,910,'mate')='{"empty":true}'::jsonb;
  begin perform public.puzzle_library('missed'); raise exception 'Guest read misses';
  exception when insufficient_privilege then null; end;
  begin perform public.puzzle_library('custom',0,902,901); raise exception 'Bad bounds';
  exception when raise_exception then assert sqlerrm='Invalid puzzle filters'; end;
end $$;
set local role authenticated;
do $$
declare rows jsonb;
begin
  perform set_config('test.uid','00000000-0000-4000-8000-000000000001',true);
  rows:=public.puzzle_library('missed');
  assert jsonb_array_length(rows)=1 and rows->0->>'id'='1';
  assert public.puzzle_library('custom',0,901,901)->>'rated'='false';
  perform set_config('test.uid','00000000-0000-4000-8000-000000000002',true);
  rows:=public.puzzle_library('missed');
  assert jsonb_array_length(rows)=1 and rows->0->>'id'='3';
  assert public.puzzle_library('custom',0,901,901)->>'rated'='true';
end $$;
rollback;

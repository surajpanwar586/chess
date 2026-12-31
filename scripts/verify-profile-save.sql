-- Only run in a new, disposable local cluster. Uses fictitious identities.
create role anon;
create role authenticated;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;
grant usage on schema auth to authenticated;
\i supabase/migrations/202612150001_create_profiles.sql
\i supabase/migrations/202612310003_profile_save_username.sql
insert into auth.users values ('00000000-0000-4000-8000-000000000001'),
 ('00000000-0000-4000-8000-000000000002');
set role anon;
do $$begin
  assert (select count(*)=2 from public.profiles where username is null);
  begin
    update public.profiles set bio='should fail';
    raise exception 'Unexpected guest edit';
  exception when insufficient_privilege then null; end;
end$$;
set role authenticated;
set test.uid='00000000-0000-4000-8000-000000000001';
do $$begin
  update public.profiles set avatar_url='avatar.png' where id=auth.uid();
  assert found;
  begin
    update public.profiles set display_name='Example' where id=auth.uid();
    raise exception 'Accepted missing username';
  exception when check_violation then null; end;
  update public.profiles set username='board_one',country='India' where id=auth.uid();
  assert found;
  begin
    update public.profiles set username=null where id=auth.uid();
    raise exception 'Cleared username';
  exception when check_violation then null; end;
  update public.profiles set username='other' where id<>auth.uid();
  assert not found;
  assert (select username='board_one' from public.profiles where id=auth.uid());
end$$;
set test.uid='00000000-0000-4000-8000-000000000002';
do $$begin
  begin
    update public.profiles set username='board_one' where id=auth.uid();
    raise exception 'Accepted duplicate';
  exception when unique_violation then null; end;
end$$;

-- Session 73. Administrators review and reply via the protected database console.
-- Requests never change authentication, profiles, clubs or games.
begin;
create table public.support_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('support','deletion')),
  message text not null check (char_length(btrim(message)) between 1 and 1500),
  reply text check (char_length(btrim(reply)) between 1 and 3000),
  created_at timestamptz not null default now(),
  unique(user_id, kind)
);
alter table public.support_requests enable row level security;
revoke all on public.support_requests from public, anon, authenticated;
grant select on public.support_requests to authenticated;
create policy read_own_requests on public.support_requests
  for select to authenticated using (user_id = (select auth.uid()));

create function public.manage_support_request(
  p_user uuid, p_kind text, p_message text, p_withdraw uuid default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  ticket public.support_requests;
begin
  if me is null or me is distinct from p_user then
    raise exception 'Account mismatch' using errcode = '42501';
  end if;
  if p_withdraw is not null then
    delete from public.support_requests
      where user_id = me and kind = p_kind and id = p_withdraw;
    if not found then raise exception 'Request changed'; end if;
    return null;
  end if;
  if p_kind = 'deletion' and p_message is distinct from 'DELETE' then
    raise exception 'Confirmation required';
  end if;
  insert into public.support_requests(user_id,kind,message)
    values(me,p_kind,btrim(p_message)) returning * into ticket;
  return to_jsonb(ticket);
end;
$$;
revoke all on function public.manage_support_request(uuid,text,text,uuid) from public,anon;
grant execute on function public.manage_support_request(uuid,text,text,uuid) to authenticated;
commit;

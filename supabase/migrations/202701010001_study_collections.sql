-- S88. Only the owner can edit. A separate random token grants read access.
create schema chess_library;
revoke all on schema chess_library from public, anon, authenticated;
grant usage on schema chess_library to anon, authenticated;

create table chess_library.collections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  share_token uuid unique,
  updated_at timestamptz not null default now(),
  unique (owner_id, title)
);
create table chess_library.entries (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references chess_library.collections(id) on delete cascade,
  kind text not null check (kind in ('game','master','puzzle')),
  source_id text not null,
  added_at timestamptz not null default now(),
  unique (collection_id, kind, source_id)
);
alter table chess_library.collections enable row level security;
alter table chess_library.entries enable row level security;
revoke all on chess_library.collections, chess_library.entries from public, anon, authenticated;

create function chess_library.manage(p_actor uuid, p_action text, p_collection uuid, p_kind text, p_value text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  c chess_library.collections;
  title_input text := btrim(p_value);
begin
  if me is null or me is distinct from p_actor then
    raise exception 'Sign in again' using errcode='42501';
  end if;
  if p_action = 'list' then
    return coalesce((select jsonb_agg(jsonb_build_object(
      'id', l.id, 'title', l.title, 'shared', l.share_token is not null,
      'count', (select count(*) from chess_library.entries e where e.collection_id = l.id)
    ) order by l.updated_at desc, l.id) from chess_library.collections l where l.owner_id = me), '[]');
  end if;
  if p_action = 'create' then
    perform pg_advisory_xact_lock(hashtextextended(me::text, 88));
    if (select count(*) from chess_library.collections where owner_id = me) >= 100 then
      raise exception 'Collection limit reached';
    end if;
    insert into chess_library.collections(owner_id,title) values (me,title_input) returning * into c;
    return jsonb_build_object('id',c.id,'title',c.title);
  end if;
  select * into c from chess_library.collections where id = p_collection and owner_id = me for update;
  if not found then raise exception 'Collection unavailable' using errcode='42501'; end if;

  if p_action = 'add' then
    if (select count(*) from chess_library.entries where collection_id=c.id) >= 100 then
      raise exception 'Collection is full';
    end if;
    if p_kind = 'game' then
      if not exists (select 1 from public.games where id = p_value::uuid and status='finished'
          and me in (white_id,black_id) and move_number > 0 and length(pgn) between 1 and 100000) then
        raise exception 'Game unavailable' using errcode='42501';
      end if;
      p_value := p_value::uuid::text;
    elsif p_kind = 'master' then
      if p_value !~ '^master-(0|[1-9][0-9]?|1[0-4][0-9]|15[0-8])$' then raise exception 'Invalid game'; end if;
    elsif p_kind = 'puzzle' then
      if not exists (select 1 from public.puzzles where id=p_value) then raise exception 'Puzzle unavailable'; end if;
    else raise exception 'Invalid item'; end if;
    insert into chess_library.entries(collection_id,kind,source_id) values(c.id,p_kind,p_value)
      on conflict (collection_id,kind,source_id) do nothing;
  elsif p_action = 'remove' then
    delete from chess_library.entries where collection_id = c.id and id = p_value::uuid;
  elsif p_action = 'rename' then
    update chess_library.collections set title = title_input where id = c.id;
  elsif p_action = 'share' then
    update chess_library.collections set share_token = coalesce(share_token, gen_random_uuid()) where id = c.id;
  elsif p_action = 'private' then
    update chess_library.collections set share_token = null where id = c.id;
  elsif p_action = 'delete' then
    delete from chess_library.collections where id = c.id;
    return '{}'::jsonb;
  else raise exception 'Invalid action'; end if;
  update chess_library.collections set updated_at=now() where id=c.id;
  return jsonb_build_object('id',c.id);
end $$;

create function chess_library.read_collection(p_collection uuid,p_token uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  c chess_library.collections;
  items jsonb;
begin
  if p_token is not null and p_collection is null then
    select * into c from chess_library.collections where share_token = p_token;
  elsif p_token is null and me is not null and p_collection is not null then
    select * into c from chess_library.collections where owner_id = me and id = p_collection;
  end if;
  if c.id is null then return null; end if;

  -- No account IDs, chat, puzzle answers or personal PGN headers in link responses.
  select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'kind',e.kind,'data',
    case e.kind
      when 'master' then to_jsonb(e.source_id)
      when 'puzzle' then case when p.id is not null then jsonb_build_object(
        'id',p.id,'fen',p.fen,'rating',p.rating) end
      when 'game' then case when g.id is not null then jsonb_build_object(
        'result',g.result,'fen',g.fen,'move_number',g.move_number,
        'pgn',btrim(regexp_replace(g.pgn, '\[[^]]*\]|\{[^}]*\}|;[^\n]*', '', 'g'), E' \n\r\t')) end
    end) order by e.added_at,e.id),'[]') into items
  from chess_library.entries e
  left join public.puzzles p on e.kind='puzzle' and p.id=e.source_id
  left join public.games g on g.id=case when e.kind='game' then e.source_id::uuid end
    and g.status='finished' and c.owner_id in (g.white_id,g.black_id)
  where e.collection_id=c.id;

  return jsonb_build_object('title',c.title,'items',items,
    'token',case when p_token is null then c.share_token end);
end $$;

create function public.library_manage(p_actor uuid,p_action text,p_collection uuid default null,
  p_kind text default null,p_value text default null)
returns jsonb language sql security invoker set search_path = '' as $$
  select chess_library.manage(p_actor,p_action,p_collection,p_kind,p_value);
$$;
create function public.library_read(p_collection uuid default null,p_token uuid default null)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select chess_library.read_collection(p_collection,p_token);
$$;

revoke all on function chess_library.manage(uuid,text,uuid,text,text),
  chess_library.read_collection(uuid,uuid), public.library_manage(uuid,text,uuid,text,text),
  public.library_read(uuid,uuid) from public,anon,authenticated;
grant execute on function chess_library.manage(uuid,text,uuid,text,text),
  public.library_manage(uuid,text,uuid,text,text) to authenticated;
grant execute on function chess_library.read_collection(uuid,uuid),
  public.library_read(uuid,uuid) to authenticated,anon;

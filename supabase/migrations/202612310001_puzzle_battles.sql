-- Invitation-only, unrated. The client receives only the current position and played moves.
create table public.puzzle_battles (
  id uuid primary key default gen_random_uuid(),
  host uuid not null references auth.users on delete cascade,
  guest uuid references auth.users on delete cascade,
  created_at timestamptz not null default clock_timestamp(),
  starts timestamptz,
  deck text[],
  points integer[] not null default '{0,0}',
  misses integer[] not null default '{0,0}',
  ply integer[] not null default '{0,0}',
  revision integer[] not null default '{0,0}',
  check (host <> guest)
);
create index puzzle_battle_host on public.puzzle_battles(host,created_at);
create index puzzle_battle_guest on public.puzzle_battles(guest,starts);
create index puzzle_battle_age on public.puzzle_battles(created_at);
alter table public.puzzle_battles enable row level security;
revoke all on public.puzzle_battles from public,anon,authenticated;

create function public.puzzle_battle(p_action text, p_room uuid default null,
  p_revision integer default null, p_move text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  me uuid := auth.uid();
  b public.puzzle_battles;
  pos public.puzzles;
  line text[];
  seat integer;
  n integer;
  stamp timestamptz;
  phase text;
  feedback text;
  puzzle jsonb;
begin
  if me is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
    or exists(select from public.play_bans where user_id=me) then
    raise exception 'Sign in with an eligible account' using errcode='42501';
  end if;
  if p_action in ('create','join') then
    perform pg_advisory_xact_lock(hashtextextended(me::text,8100));
  end if;
  if p_action='create' then
    delete from public.puzzle_battles where created_at < now()-interval '1 day';
    select * into b from public.puzzle_battles where host=me and guest is null
      and created_at>now()-interval '10 minutes' limit 1 for update;
    if not found then
      if exists(select from public.puzzle_battles where host=me and created_at>now()-interval '15 seconds') then
        raise exception 'Wait before creating another battle';
      end if;
      insert into public.puzzle_battles(host) values(me) returning * into b;
    end if;
  elsif p_action in ('status','join','move') then
    select * into b from public.puzzle_battles where id=p_room for update;
    if not found then raise exception 'Battle unavailable'; end if;
    if p_action='status' and b.host<>me and b.guest is null and
      b.created_at>clock_timestamp()-interval '10 minutes' then
      return jsonb_build_object('room',b.id,'phase','invite');
    end if;
    if p_action='join' and b.host<>me and b.guest is null and
        b.created_at>clock_timestamp()-interval '10 minutes' then
      if exists(select from public.play_bans where user_id=b.host) then raise exception 'Battle unavailable'; end if;
      -- Start with easier puzzles and use one randomly sampled deck for both players.
      select array_agg(id order by rating,id) into b.deck from (
        select id,rating from public.puzzles
        where cardinality(string_to_array(moves,' ')) in (3,5)
        order by random() limit 120
      ) pool;
      if b.deck is null then raise exception 'No puzzles available'; end if;
      update public.puzzle_battles set guest=me, starts=clock_timestamp()+interval '4 seconds',
        deck=b.deck where id=b.id returning * into b;
    end if;
  else raise exception 'Invalid action';
  end if;
  seat:=case when me=b.host then 1 when me=b.guest then 2 end;
  if seat is null then raise exception 'Battle unavailable' using errcode='42501'; end if;
  stamp:=clock_timestamp();
  phase:=case
    when b.starts is null then case when stamp>=b.created_at+interval '10 minutes' then 'expired' else 'waiting' end
    when stamp<b.starts then 'ready'
    when stamp>=b.starts+interval '180 seconds' or 3=any(b.misses)
      or greatest(b.points[1]+b.misses[1],b.points[2]+b.misses[2])>=cardinality(b.deck) then 'over'
    else 'playing' end;
  if phase='playing' then
    n:=b.points[seat]+b.misses[seat]+1;
    select * into strict pos from public.puzzles where id=b.deck[n];
    line:=string_to_array(pos.moves,' ');
    if p_action='move' and p_revision=b.revision[seat] then
      if p_move is null or p_move !~ '^[a-h][1-8][a-h][1-8][qrbn]?$' then raise exception 'Invalid move'; end if;
      if p_move<>line[b.ply[seat]+1] then
        b.misses[seat]:=b.misses[seat]+1;
        feedback:='miss';
      elsif b.ply[seat]+1=cardinality(line) then
        b.points[seat]:=b.points[seat]+1;
        feedback:='solved';
      else
        b.ply[seat]:=b.ply[seat]+2;
        feedback:='correct';
      end if;
      if feedback<>'correct' then
        b.ply[seat]:=0;
        n:=n+1;
        if b.misses[seat]=3 or n>cardinality(b.deck) then
          phase:='over';
        else
          select * into strict pos from public.puzzles where id=b.deck[n];
          line:=string_to_array(pos.moves,' ');
        end if;
      end if;
      b.revision[seat]:=b.revision[seat]+1;
      update public.puzzle_battles set points=b.points,misses=b.misses,ply=b.ply,
        revision=b.revision where id=b.id;
    end if;
    if phase='playing' then
      puzzle:=jsonb_build_object('fen',pos.fen,'rating',pos.rating,'id',n,'history',line[1:b.ply[seat]]);
    end if;
  end if;
  return jsonb_build_object('room',b.id,'phase',phase,'seat',seat,'points',b.points,
    'misses',b.misses,'revision',b.revision[seat],'feedback',feedback,'puzzle',puzzle,
    'ms',case when phase='over' then 0 else
      ceil(1000*extract(epoch from (case when phase='ready' then b.starts
      when phase='playing' then b.starts+interval '180 seconds'
      else b.created_at+interval '10 minutes' end)-stamp)) end);
end $$;
revoke all on function public.puzzle_battle(text,uuid,integer,text) from public,anon;
grant execute on function public.puzzle_battle(text,uuid,integer,text) to authenticated;

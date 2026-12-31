-- Read-only puzzle selection. Only puzzle-play checks moves and awards points.
create function public.puzzle_library(
  p_mode text, p_offset integer default 0, p_min integer default 1,
  p_max integer default 5000, p_theme text default null, p_recent text[] default '{}'
) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  result jsonb;
begin
  if p_offset is null or p_offset not between 0 and 100000 then
    raise exception 'Invalid page';
  end if;
  if p_mode='custom' then
    if p_min is null or p_max is null or p_min < 1 or p_max > 5000 or p_min > p_max or
       (p_theme is not null and p_theme !~ '^[A-Za-z0-9]{1,64}$') or
       cardinality(p_recent)>20 then raise exception 'Invalid puzzle filters'; end if;
    select jsonb_build_object('id',p.id,'fen',p.fen,'rating',p.rating,
      'rated',me is not null and r.puzzle_id is null,
      'playerRating',coalesce((select rating from public.puzzle_ratings where user_id=me),100))
      into result
      from public.puzzles p left join public.puzzle_results r
        on r.puzzle_id=p.id and r.user_id=me
      where p.rating between p_min and p_max and
        (p_theme is null or string_to_array(p.themes,' ') @> array[p_theme])
      order by (p.id=any(coalesce(p_recent,'{}'))),r.puzzle_id is not null,random()
      limit 1;
    return coalesce(result,'{"empty":true}'::jsonb);
  elsif p_mode='missed' then
    if me is null then raise exception 'Sign in required' using errcode='42501'; end if;
    select jsonb_agg(x order by x.missed desc,x.id) into result from (
      select p.id,p.fen,p.rating,r.created_at as missed
      from public.puzzle_results r join public.puzzles p on p.id=r.puzzle_id
      where r.user_id=me and not r.correct
      order by r.created_at desc,p.id limit 21 offset p_offset
    ) x;
  elsif p_mode='archive' then
    select jsonb_agg(x order by x.date desc) into result from (
      select p.id,p.fen,p.rating,d.puzzle_day as date
      from public.daily_puzzles d join public.puzzles p on p.id=d.puzzle_id
      where d.puzzle_day < (statement_timestamp() at time zone 'Asia/Kolkata')::date
      order by d.puzzle_day desc limit 21 offset p_offset
    ) x;
  else raise exception 'Invalid mode';
  end if;
  return coalesce(result,'[]'::jsonb);
end $$;
revoke all on function public.puzzle_library(text,integer,integer,integer,text,text[]) from public;
grant execute on function public.puzzle_library(text,integer,integer,integer,text,text[]) to anon,authenticated;

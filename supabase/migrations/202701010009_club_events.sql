-- Session 105
BEGIN;
SET LOCAL lock_timeout='5s';
ALTER TABLE public.arenas ADD COLUMN home_club uuid, ADD COLUMN away_club uuid,
  ADD CONSTRAINT arena_club_sides CHECK(away_club IS NULL OR (home_club IS NOT NULL AND home_club<>away_club));
CREATE INDEX arena_home ON public.arenas(home_club,starts_at DESC) WHERE home_club IS NOT NULL;
CREATE INDEX arena_away ON public.arenas(away_club,starts_at DESC) WHERE away_club IS NOT NULL;
-- Preserve scores after a member leaves. Never reassign a player during an event.
ALTER TABLE public.arena_players ADD COLUMN team uuid;

CREATE FUNCTION public.club_arena_create(p_club uuid,p_opponent uuid,p_title text,p_minutes int,p_seconds int)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE event_id uuid;
BEGIN
  IF NOT EXISTS(SELECT FROM public.clubs WHERE id=p_club AND owner_id=auth.uid()) THEN
    RAISE EXCEPTION 'Only the club owner can create events';
  END IF;
  IF p_opponent IS NOT NULL AND (p_opponent=p_club OR NOT EXISTS(SELECT FROM public.clubs WHERE id=p_opponent))
    THEN RAISE EXCEPTION 'Choose another club'; END IF;
  event_id:=(public.arena_step('create',NULL,p_title,p_minutes,p_seconds)->>'id')::uuid;
  UPDATE public.arenas SET home_club=p_club,away_club=p_opponent WHERE id=event_id;
  UPDATE public.arena_players SET team=p_club WHERE arena_id=event_id AND user_id=auth.uid();
  RETURN event_id;
END $$;

CREATE FUNCTION public.club_events(p_club uuid)
RETURNS TABLE(id uuid,title text,home text,away text,starts_at timestamptz,ends_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT a.id,a.title,h.name,v.name,a.starts_at,a.ends_at FROM public.arenas a
  JOIN public.clubs h ON h.id=a.home_club LEFT JOIN public.clubs v ON v.id=a.away_club
  WHERE p_club IN (a.home_club,a.away_club)
    AND EXISTS(SELECT FROM public.club_members WHERE club_id=p_club AND user_id=auth.uid())
  ORDER BY a.starts_at DESC LIMIT 12
$$;
REVOKE ALL ON FUNCTION public.club_arena_create(uuid,uuid,text,int,int),public.club_events(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.club_arena_create(uuid,uuid,text,int,int),public.club_events(uuid) TO authenticated;

-- Keep the public arena API and its pairing locks. Fail if the original definition has drifted.
DO $migration$
DECLARE
  listing text:=pg_get_functiondef('public.arena_list()'::regprocedure);
  fn text:=pg_get_functiondef('public.arena_step(text,uuid,text,integer,integer)'::regprocedure);
  gate text:='IF NOT FOUND THEN RAISE EXCEPTION ''Arena unavailable''; END IF;';
  pairing text:='AND p.user_id<>me AND p.ready_at IS NOT NULL';
  insert_player text:='INSERT INTO public.arena_players(arena_id,user_id,ready_at,last_seen)';
BEGIN
  IF strpos(listing,'WHERE auth.uid() IS NOT NULL')=0 OR strpos(fn,gate)=0 OR strpos(fn,pairing)=0
    OR strpos(fn,insert_player)=0 OR strpos(fn,'VALUES(a.id,me,stamp,stamp)')=0
    OR strpos(fn,'board jsonb;')=0 OR strpos(fn,'''standings'',board')=0 THEN
    RAISE EXCEPTION 'Unexpected arena definition';
  END IF;
  EXECUTE replace(listing,'WHERE auth.uid() IS NOT NULL','WHERE auth.uid() IS NOT NULL AND a.home_club IS NULL');
  fn:=replace(fn,'board jsonb;','board jsonb; side_id uuid;');
  fn:=replace(fn,gate,gate||$access$
    IF a.home_club IS NOT NULL THEN
      SELECT team INTO side_id FROM public.arena_players WHERE arena_id=a.id AND user_id=me;
      IF side_id IS NULL THEN
        SELECT club_id INTO side_id FROM public.club_members
          WHERE user_id=me AND club_id IN (a.home_club,a.away_club)
          ORDER BY (club_id=a.home_club) DESC LIMIT 1;
      END IF;
      IF side_id IS NULL OR NOT EXISTS(SELECT FROM public.club_members WHERE user_id=me AND club_id=side_id)
        THEN RAISE EXCEPTION 'Arena unavailable'; END IF;
    END IF;
  $access$);
  fn:=replace(fn,insert_player,'INSERT INTO public.arena_players(arena_id,user_id,ready_at,last_seen,team)');
  fn:=replace(fn,'VALUES(a.id,me,stamp,stamp)','VALUES(a.id,me,stamp,stamp,side_id)');
  fn:=replace(fn,pairing,pairing||$filter$
        AND (a.home_club IS NULL OR EXISTS(SELECT FROM public.club_members m
          WHERE m.club_id=p.team AND m.user_id=p.user_id))
        AND (a.away_club IS NULL OR p.team<>side_id)
  $filter$);
  fn:=replace(fn,'''standings'',board',$scores$'standings',board,'club_event',a.home_club IS NOT NULL,
    'teams',CASE WHEN a.away_club IS NOT NULL THEN (
      SELECT jsonb_agg(jsonb_build_object('name',c.name,'mine',c.id=side_id,
        'points',coalesce((SELECT sum((x->>'points')::int) FROM jsonb_array_elements(board) x
          JOIN public.arena_players ap ON ap.arena_id=a.id AND ap.user_id=(x->>'user_id')::uuid
          WHERE ap.team=c.id),0)) ORDER BY c.id=a.home_club DESC)
      FROM public.clubs c WHERE c.id IN (a.home_club,a.away_club)
    ) END$scores$);
  EXECUTE fn;
END $migration$;
NOTIFY pgrst,'reload schema';
COMMIT;

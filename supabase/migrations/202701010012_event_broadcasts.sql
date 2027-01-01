-- Session 110. Event links point only to active public spectator snapshots.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE FUNCTION public.live_event_boards()
RETURNS TABLE(id uuid,format_name text,event_title text,white_name text,black_name text,move_number integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  WITH boards AS (
    SELECT g.game_id,'Arena' AS kind,a.title AS title FROM public.arena_games g
      JOIN public.arenas a ON a.id=g.arena_id
      WHERE a.home_club IS NULL AND a.starts_at<=now() AND a.ends_at>now() AND g.closed_at IS NULL
    UNION ALL
    SELECT b.game_id,'Swiss',s.title||' - Round '||b.round_no FROM public.swiss_boards b
      JOIN public.swiss_events s ON s.id=b.event_id
      WHERE s.finished_at IS NULL AND s.round_no=b.round_no
    UNION ALL
    SELECT d.game,'Daily','Daily tournament #'||d.cup||' - Round '||d.round_no
      FROM public.daily_boards d JOIN public.daily_cups c ON d.cup=c.id AND c.stage=d.round_no
  )
  SELECT g.id,b.kind,b.title,g.white_name,g.black_name,g.move_number::integer
    FROM boards b JOIN public.spectator_games g ON g.id=b.game_id
    WHERE g.status='active' ORDER BY g.updated_at DESC,g.id LIMIT 60
$$;
REVOKE ALL ON FUNCTION public.live_event_boards() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.live_event_boards() TO anon,authenticated;

CREATE TABLE public.chess_broadcasts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  streamer text NOT NULL CHECK(char_length(streamer) BETWEEN 2 AND 60),
  video_id text NOT NULL CHECK(video_id ~ '^[a-zA-Z0-9_-]{11}$'),
  approved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  ended_at timestamptz
);
CREATE INDEX broadcast_expiry ON public.chess_broadcasts(expires_at) WHERE ended_at IS NULL;
ALTER TABLE public.chess_broadcasts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.chess_broadcasts FROM PUBLIC,anon,authenticated;
GRANT SELECT(id,streamer,video_id,expires_at) ON public.chess_broadcasts TO anon,authenticated;
CREATE POLICY active_broadcasts ON public.chess_broadcasts FOR SELECT TO anon,authenticated
  USING(ended_at IS NULL AND expires_at>now());

CREATE FUNCTION public.manage_broadcast(p_action text,p_id uuid DEFAULT NULL,p_name text DEFAULT NULL,
  p_video text DEFAULT NULL,p_hours int DEFAULT NULL,p_permission boolean DEFAULT false)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE item uuid;
BEGIN
  IF NOT public.can_publish_news() THEN RAISE EXCEPTION 'Admin required' USING ERRCODE='42501'; END IF;
  IF p_action='list' AND p_permission IS TRUE AND p_hours IN (1,2,4,8) THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(p_video,110));
    IF EXISTS(SELECT FROM public.chess_broadcasts WHERE video_id=p_video AND ended_at IS NULL AND expires_at>now())
      THEN RAISE EXCEPTION 'Already listed'; END IF;
    INSERT INTO public.chess_broadcasts(streamer,video_id,approved_by,expires_at)
    VALUES(btrim(regexp_replace(p_name,'[[:space:]]+',' ','g')),p_video,auth.uid(),now()+make_interval(hours=>p_hours))
    RETURNING id INTO item;
  ELSIF p_action='end' THEN
    UPDATE public.chess_broadcasts SET ended_at=now() WHERE id=p_id AND ended_at IS NULL RETURNING id INTO item;
  END IF;
  IF item IS NULL THEN RAISE EXCEPTION 'Invalid broadcast request'; END IF;
  RETURN item;
END $$;
REVOKE ALL ON FUNCTION public.manage_broadcast(text,uuid,text,text,int,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.manage_broadcast(text,uuid,text,text,int,boolean) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;

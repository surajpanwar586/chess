-- S43_02_Beginner_Ratings
-- Existing player ratings, game records and chart points are not rewritten.
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.player_ratings ALTER COLUMN rating SET DEFAULT 100;
ALTER TABLE public.matchmaking_queue ALTER COLUMN rating_snapshot SET DEFAULT 100;

-- Apply the floor before the history trigger records each new rating.
-- No change to the Glicko-2 calculation, deviation, volatility or game count.
CREATE OR REPLACE FUNCTION public.enforce_rating_floor()
RETURNS trigger LANGUAGE plpgsql SET search_path = ''
AS $$
BEGIN
  IF NEW.rating < 100 THEN NEW.rating := 100; END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_rating_floor() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS player_rating_floor ON public.player_ratings;
CREATE TRIGGER player_rating_floor
BEFORE INSERT OR UPDATE OF rating ON public.player_ratings
FOR EACH ROW EXECUTE FUNCTION public.enforce_rating_floor();

CREATE OR REPLACE FUNCTION public.matchmaking_step_v2(
  p_user_id uuid,
  p_action text,
  p_ticket_id uuid,
  p_initial_seconds integer,
  p_increment_seconds integer,
  p_rated boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  mine public.matchmaking_queue%ROWTYPE;
  peer public.matchmaking_queue%ROWTYPE;
  stamp timestamptz;
  fresh_after timestamptz;
  game_key uuid;
  white_first boolean;
  snapshot integer;
BEGIN
  IF p_user_id IS NULL OR p_action IS NULL OR p_action NOT IN ('start','poll','cancel') THEN
    RAISE EXCEPTION 'Invalid matchmaking request' USING ERRCODE = '22023';
  END IF;
  IF p_action = 'start' THEN
    IF p_rated IS NULL THEN
      RAISE EXCEPTION 'Missing matchmaking mode' USING ERRCODE = '22023';
    END IF;
    IF p_initial_seconds IS NULL OR p_increment_seconds IS NULL OR
       (p_initial_seconds, p_increment_seconds) NOT IN
       ((60,0),(120,1),(180,0),(180,2),(300,0),(600,0),(900,10),(1800,0)) THEN
      RAISE EXCEPTION 'Invalid time control' USING ERRCODE = '22023';
    END IF;
  ELSIF p_ticket_id IS NULL THEN
    RAISE EXCEPTION 'Missing search ticket' USING ERRCODE = '22023';
  END IF;

  -- Serialize requests from the same account even before it has a queue row.
  PERFORM pg_advisory_xact_lock(hashtextextended('chess:queue:' || p_user_id::text, 0));
  SELECT * INTO mine FROM public.matchmaking_queue
  WHERE user_id = p_user_id FOR UPDATE;
  stamp := clock_timestamp();
  fresh_after := stamp - interval '45 seconds';

  IF p_action <> 'start' AND mine.ticket_id IS DISTINCT FROM p_ticket_id THEN
    RETURN jsonb_build_object('status','expired');
  END IF;

  -- A match that committed first wins over a late cancel or another start.
  IF mine.matched_game_id IS NOT NULL THEN
    IF p_action <> 'start' OR EXISTS (
      SELECT 1 FROM public.games WHERE id = mine.matched_game_id AND status = 'active'
    ) THEN
      RETURN jsonb_build_object('status','matched','gameId',mine.matched_game_id,
                                'ticketId',mine.ticket_id,'rated',mine.rated);
    END IF;
  END IF;

  IF p_action = 'cancel' THEN
    DELETE FROM public.matchmaking_queue
    WHERE user_id = p_user_id AND ticket_id = p_ticket_id AND matched_game_id IS NULL;
    RETURN jsonb_build_object('status','cancelled');
  END IF;

  IF mine.user_id IS NULL OR mine.matched_game_id IS NOT NULL OR mine.last_seen_at <= fresh_after THEN
    IF p_action = 'poll' THEN
      RETURN jsonb_build_object('status','expired');
    END IF;
    DELETE FROM public.matchmaking_queue WHERE user_id = p_user_id;
    -- Only the server chooses the pool and reads the player's current rating.
    SELECT round(r.rating)::integer INTO STRICT snapshot
    FROM public.player_ratings r
    WHERE r.user_id = p_user_id
      AND r.pool = public.game_rating_pool(p_initial_seconds,p_increment_seconds);
    INSERT INTO public.matchmaking_queue
      (user_id, initial_time_seconds, increment_seconds, queued_at, last_seen_at, rated, rating_snapshot)
    VALUES (p_user_id, p_initial_seconds, p_increment_seconds, stamp, stamp, p_rated, snapshot)
    RETURNING * INTO mine;
  ELSE
    IF p_action = 'start' AND (mine.initial_time_seconds, mine.increment_seconds, mine.rated)
       <> (p_initial_seconds, p_increment_seconds, p_rated) THEN
      RETURN jsonb_build_object('status','already_waiting','ticketId',mine.ticket_id,'rated',mine.rated,
        'initialSeconds',mine.initial_time_seconds,'incrementSeconds',mine.increment_seconds);
    END IF;
    UPDATE public.matchmaking_queue SET last_seen_at = stamp WHERE user_id = p_user_id;
  END IF;

  -- Start within 100 points. Each player widens by 50 every 15 seconds, up to 400.
  -- Casual only: after BOTH wait 45s, allow wider gaps, preferring the closest rating.
  SELECT q.* INTO peer FROM public.matchmaking_queue q
  WHERE q.user_id <> p_user_id AND q.matched_game_id IS NULL
    AND q.rated = mine.rated
    AND q.initial_time_seconds = mine.initial_time_seconds
    AND q.increment_seconds = mine.increment_seconds
    AND q.last_seen_at > fresh_after
    AND (
      abs(q.rating_snapshot::bigint - mine.rating_snapshot) <=
        least(400, 100 + 50 * greatest(0, floor(extract(epoch FROM
          (stamp - greatest(q.queued_at, mine.queued_at))) / 15)))
      OR (NOT mine.rated AND greatest(q.queued_at, mine.queued_at) <= stamp - interval '45 seconds')
    )
  ORDER BY
    CASE WHEN mine.rated THEN 0 ELSE abs(q.rating_snapshot::bigint - mine.rating_snapshot) END,
    q.queued_at, q.user_id
  LIMIT 1 FOR UPDATE OF q SKIP LOCKED;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status','waiting','ticketId',mine.ticket_id,'rated',mine.rated,
      'queuedAt',mine.queued_at,'initialSeconds',mine.initial_time_seconds,
      'incrementSeconds',mine.increment_seconds);
  END IF;

  white_first := random() < 0.5;
  INSERT INTO public.games
    (white_id, black_id, status, initial_time_seconds, increment_seconds, rated)
  VALUES (
    CASE WHEN white_first THEN mine.user_id ELSE peer.user_id END,
    CASE WHEN white_first THEN peer.user_id ELSE mine.user_id END,
    'active', mine.initial_time_seconds, mine.increment_seconds, mine.rated
  ) RETURNING id INTO game_key;

  UPDATE public.matchmaking_queue SET matched_game_id = game_key
  WHERE ticket_id IN (mine.ticket_id, peer.ticket_id) AND matched_game_id IS NULL;
  IF (SELECT count(*) FROM public.matchmaking_queue WHERE matched_game_id = game_key) <> 2 THEN
    RAISE EXCEPTION 'Match could not be linked';
  END IF;
  RETURN jsonb_build_object('status','matched','gameId',game_key,'ticketId',mine.ticket_id,'rated',mine.rated);
END;
$$;


REVOKE ALL ON FUNCTION public.matchmaking_step_v2(uuid,text,uuid,integer,integer,boolean)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.matchmaking_step_v2(uuid,text,uuid,integer,integer,boolean)
TO service_role;


COMMIT;

SELECT
  (SELECT column_default FROM information_schema.columns WHERE table_schema='public'
    AND table_name='player_ratings' AND column_name='rating') AS starting_rating,
  (SELECT column_default FROM information_schema.columns WHERE table_schema='public'
    AND table_name='matchmaking_queue' AND column_name='rating_snapshot') AS queue_default,
  EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.player_ratings'::regclass
    AND tgname='player_rating_floor' AND tgenabled='O') AS floor_enabled,
  (SELECT count(*) FROM public.player_ratings) AS existing_rating_rows;

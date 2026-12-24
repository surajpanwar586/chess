-- S43_01_Player_Stats
-- Add private chart points without modifying the Glicko-2 calculation or existing results.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE public.rating_history (
  user_id uuid NOT NULL,
  pool text NOT NULL,
  game_number integer NOT NULL CHECK (game_number >= 0),
  rating double precision NOT NULL,
  recorded_at timestamptz,
  PRIMARY KEY (user_id, pool, game_number),
  FOREIGN KEY (user_id, pool) REFERENCES public.player_ratings(user_id, pool)
    ON DELETE CASCADE
);

ALTER TABLE public.rating_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.rating_history FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.rating_history TO authenticated;
CREATE POLICY "Read own rating history" ON public.rating_history
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

-- The existing rated-game transaction increments games_played once per player.
-- A draw with an unchanged rating still creates a point.
CREATE FUNCTION public.record_rating_point()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.rating_history(user_id,pool,game_number,rating,recorded_at)
  VALUES (NEW.user_id, NEW.pool, NEW.games_played, NEW.rating, NEW.last_rated_at);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.record_rating_point() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER ratings_record_start
AFTER INSERT ON public.player_ratings
FOR EACH ROW EXECUTE FUNCTION public.record_rating_point();

CREATE TRIGGER ratings_record_progress
AFTER UPDATE OF games_played ON public.player_ratings
FOR EACH ROW WHEN (NEW.games_played > OLD.games_played)
EXECUTE FUNCTION public.record_rating_point();

-- The original start was 1200. Earlier intermediate ratings were never stored.
-- Leave the unknown start timestamp and any gaps alone.
INSERT INTO public.rating_history(user_id,pool,game_number,rating)
SELECT user_id,pool,0,1200 FROM public.player_ratings WHERE games_played > 0;

INSERT INTO public.rating_history(user_id,pool,game_number,rating,recorded_at)
SELECT user_id,pool,games_played,rating,last_rated_at FROM public.player_ratings;

-- Same scope as Game History. No caller-supplied account ID, no RLS bypass.
CREATE FUNCTION public.my_game_stats()
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  WITH me AS (SELECT auth.uid() AS id),
  finished AS (
    SELECT g.result, g.white_id = me.id AS is_white
    FROM public.games g CROSS JOIN me
    WHERE g.status = 'finished' AND (g.white_id = me.id OR g.black_id = me.id)
  ),
  totals AS (
    SELECT count(*) AS total,
      count(*) FILTER (WHERE result = CASE WHEN is_white THEN '1-0' ELSE '0-1' END) AS wins,
      count(*) FILTER (WHERE result = CASE WHEN is_white THEN '0-1' ELSE '1-0' END) AS losses,
      count(*) FILTER (WHERE result = '1/2-1/2') AS draws
    FROM finished
  )
  SELECT jsonb_build_object(
    'total',total,'wins',wins,'losses',losses,'draws',draws,
    'win_percent',round(100.0 * wins / nullif(total,0),1),
    'ratings',coalesce((
      SELECT jsonb_object_agg(r.pool, jsonb_build_object(
        'rating', r.rating, 'games', r.games_played,
        'points', (
          SELECT jsonb_agg(to_jsonb(p) ORDER BY p.game_number)
          FROM (
            SELECT h.game_number, h.rating, h.recorded_at
            FROM public.rating_history h
            WHERE h.user_id = r.user_id AND h.pool = r.pool
            ORDER BY h.game_number DESC LIMIT 101
          ) p
        )
      ))
      FROM public.player_ratings r WHERE r.user_id = (SELECT id FROM me)
    ), '{}'::jsonb)
  ) FROM totals WHERE (SELECT id FROM me) IS NOT NULL;
$$;
REVOKE ALL ON FUNCTION public.my_game_stats() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.my_game_stats() TO authenticated;

COMMIT;

-- Read-only installation check. Only aggregate counts are returned.
SELECT
  count(*) FILTER (WHERE game_number = 0) AS starting_points,
  count(*) FILTER (WHERE game_number > 0) AS rated_points,
  (SELECT count(*) FROM public.player_ratings) AS rating_rows,
  has_function_privilege('authenticated','public.my_game_stats()','EXECUTE') AS user_can_view,
  has_function_privilege('anon','public.my_game_stats()','EXECUTE') AS guest_can_view,
  has_table_privilege('authenticated','public.rating_history','INSERT') AS user_can_insert
FROM public.rating_history;

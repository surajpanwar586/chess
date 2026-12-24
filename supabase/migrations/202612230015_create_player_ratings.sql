-- S41_02_Create_Player_Ratings
-- Storage only. No game is converted to rated play by this migration.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE public.player_ratings (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  pool text NOT NULL CHECK (pool IN ('bullet','blitz','rapid')),
  rating double precision NOT NULL DEFAULT 1200
    CHECK (rating > '-Infinity'::float8 AND rating < 'Infinity'::float8),
  rating_deviation double precision NOT NULL DEFAULT 350
    CHECK (rating_deviation > 0 AND rating_deviation < 'Infinity'::float8),
  volatility double precision NOT NULL DEFAULT 0.06
    CHECK (volatility > 0 AND volatility < 'Infinity'::float8),
  games_played integer NOT NULL DEFAULT 0 CHECK (games_played >= 0),
  last_rated_at timestamptz,
  PRIMARY KEY (user_id, pool)
);

-- The future server-side rating transaction must claim the game ID once
-- and update both players in the same transaction.
CREATE TABLE public.rated_game_log (
  game_id uuid PRIMARY KEY REFERENCES public.games(id) ON DELETE CASCADE,
  pool text NOT NULL CHECK (pool IN ('bullet','blitz','rapid')),
  processed_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.player_ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rated_game_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.player_ratings, public.rated_game_log
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.player_ratings TO authenticated;
CREATE POLICY "Players can read their own ratings"
  ON public.player_ratings FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE FUNCTION public.initialize_player_ratings()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.player_ratings (user_id, pool)
  VALUES (NEW.id,'bullet'), (NEW.id,'blitz'), (NEW.id,'rapid')
  ON CONFLICT (user_id, pool) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.initialize_player_ratings()
  FROM PUBLIC, anon, authenticated;

CREATE TRIGGER profiles_initialize_player_ratings
AFTER INSERT ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.initialize_player_ratings();

INSERT INTO public.player_ratings (user_id, pool)
SELECT p.id, x.pool FROM public.profiles p
CROSS JOIN (VALUES ('bullet'),('blitz'),('rapid')) AS x(pool)
ON CONFLICT (user_id, pool) DO NOTHING;

COMMIT;

SELECT (SELECT count(*) FROM public.profiles) AS profiles,
  count(*) FILTER (WHERE pool='bullet') AS bullet,
  count(*) FILTER (WHERE pool='blitz') AS blitz,
  count(*) FILTER (WHERE pool='rapid') AS rapid,
  count(*) FILTER (WHERE rating=1200 AND rating_deviation=350
    AND volatility=0.06 AND games_played=0) AS starting_rows,
  (SELECT count(*) FROM public.rated_game_log) AS processed_games
FROM public.player_ratings;

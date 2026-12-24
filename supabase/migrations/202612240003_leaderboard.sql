-- S44_01_Create_Leaderboard
-- One public top 50 per time category. No changes to existing table grants.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE FUNCTION public.chess_leaderboard(p_pool text)
RETURNS TABLE (
  position_no bigint,
  player_name text,
  username text,
  rating numeric,
  rated_games integer
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT rank() OVER (ORDER BY round(r.rating::numeric,2) DESC),
         coalesce(nullif(btrim(p.display_name),''), nullif(btrim(p.username),''), 'Player'),
         nullif(btrim(p.username),''),
         round(r.rating::numeric,2),
         r.games_played
  FROM public.player_ratings AS r
  JOIN public.profiles AS p ON p.id = r.user_id
  WHERE p_pool IN ('bullet','blitz','rapid')
    AND r.pool = p_pool AND r.games_played >= 10
  ORDER BY round(r.rating::numeric,2) DESC, r.games_played DESC, r.user_id
  LIMIT 50;
$$;

REVOKE ALL ON FUNCTION public.chess_leaderboard(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.chess_leaderboard(text) TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;

-- Show one row per pool even if nobody qualifies yet.
SELECT v.pool,
  (SELECT count(*) FROM public.player_ratings r
   WHERE r.pool = v.pool AND r.games_played >= 10) AS eligible_players,
  (SELECT count(*) FROM public.chess_leaderboard(v.pool)) AS displayed_players,
  has_function_privilege('anon','public.chess_leaderboard(text)','EXECUTE') AS guest_can_view,
  has_table_privilege('anon','public.player_ratings','SELECT') AS guest_can_read_raw_ratings,
  (SELECT column_default FROM information_schema.columns
   WHERE table_schema='public' AND table_name='player_ratings' AND column_name='rating') AS starting_rating
FROM (VALUES ('bullet'),('blitz'),('rapid')) AS v(pool);

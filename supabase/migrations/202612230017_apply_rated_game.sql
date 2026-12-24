-- S41_04_Apply_Rated_Game
-- Only newly finished rated games. No historical backfill or matchmaking changes.
BEGIN;
SET LOCAL lock_timeout = '5s';

-- Estimate a 40-move game. Matches all eight current time controls.
CREATE FUNCTION public.game_rating_pool(p_seconds integer, p_increment integer)
RETURNS text LANGUAGE sql IMMUTABLE STRICT SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_seconds::bigint + 40::bigint * p_increment < 180 THEN 'bullet'
    WHEN p_seconds::bigint + 40::bigint * p_increment < 600 THEN 'blitz'
    ELSE 'rapid'
  END;
$$;
REVOKE ALL ON FUNCTION public.game_rating_pool(integer,integer)
  FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.apply_rated_game()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  category text;
  white_score float8;
  w public.player_ratings%ROWTYPE;
  b public.player_ratings%ROWTYPE;
  next_w record;
  next_b record;
  stamp timestamptz;
  locked_count integer;
BEGIN
  -- Rematch requests or other changes to a finished row are not new results.
  IF TG_OP = 'UPDATE' AND OLD.status = 'finished' THEN RETURN NEW; END IF;
  IF NEW.white_id IS NULL OR NEW.black_id IS NULL OR NEW.white_id = NEW.black_id THEN
    RAISE EXCEPTION 'Rated games require two distinct players';
  END IF;
  CASE NEW.result
    WHEN '1-0' THEN white_score := 1;
    WHEN '0-1' THEN white_score := 0;
    WHEN '1/2-1/2' THEN white_score := 0.5;
    ELSE RAISE EXCEPTION 'Invalid rated game result';
  END CASE;
  category := public.game_rating_pool(NEW.initial_time_seconds,NEW.increment_seconds);

  -- The unique claim, both updates and the game result commit or roll back together.
  INSERT INTO public.rated_game_log(game_id,pool) VALUES(NEW.id,category)
    ON CONFLICT (game_id) DO NOTHING;
  IF NOT FOUND THEN RETURN NEW; END IF;

  -- Lock in a fixed order even when colors are reversed in another game.
  PERFORM r.user_id FROM public.player_ratings r
    WHERE r.pool = category AND r.user_id IN (NEW.white_id,NEW.black_id)
    ORDER BY r.user_id FOR UPDATE;
  GET DIAGNOSTICS locked_count = ROW_COUNT;
  IF locked_count <> 2 THEN RAISE EXCEPTION 'Missing player rating for %', category; END IF;

  SELECT * INTO STRICT w FROM public.player_ratings
    WHERE user_id = NEW.white_id AND pool = category;
  SELECT * INTO STRICT b FROM public.player_ratings
    WHERE user_id = NEW.black_id AND pool = category;

  -- Each game is one rating period. Both sides use the same pre-game snapshot.
  SELECT * INTO STRICT next_w FROM public.glicko2_calculate(
    w.rating,w.rating_deviation,w.volatility,ARRAY[b.rating],ARRAY[b.rating_deviation],ARRAY[white_score]);
  SELECT * INTO STRICT next_b FROM public.glicko2_calculate(
    b.rating,b.rating_deviation,b.volatility,ARRAY[w.rating],ARRAY[w.rating_deviation],ARRAY[1-white_score]);

  stamp := clock_timestamp();
  UPDATE public.player_ratings SET
    rating = next_w.new_rating, rating_deviation = next_w.new_rd,
    volatility = next_w.new_volatility, games_played = games_played + 1, last_rated_at = stamp
    WHERE user_id = NEW.white_id AND pool = category;
  UPDATE public.player_ratings SET
    rating = next_b.new_rating, rating_deviation = next_b.new_rd,
    volatility = next_b.new_volatility, games_played = games_played + 1, last_rated_at = stamp
    WHERE user_id = NEW.black_id AND pool = category;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.apply_rated_game() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER games_apply_rated_result
AFTER INSERT OR UPDATE ON public.games
FOR EACH ROW WHEN (NEW.rated IS TRUE AND NEW.status = 'finished')
EXECUTE FUNCTION public.apply_rated_game();
COMMIT;

-- Read-only installation summary.
SELECT t.tgname AS trigger_name, t.tgenabled = 'O' AS enabled,
  public.game_rating_pool(120,1) AS "2+1",
  public.game_rating_pool(180,2) AS "3+2",
  public.game_rating_pool(600,0) AS "10+0",
  (SELECT count(*) FROM public.rated_game_log) AS processed_games
FROM pg_trigger t WHERE t.tgrelid = 'public.games'::regclass
  AND t.tgname = 'games_apply_rated_result';

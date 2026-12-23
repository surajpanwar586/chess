-- S36_04_Finish_Expired_Game
BEGIN;

CREATE OR REPLACE FUNCTION public.finish_expired_game(
  p_game_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  g public.games%ROWTYPE;
  white_turn boolean;
  remaining bigint;
  drawn boolean;
  score text;
  history text;

BEGIN
  -- Lock the game to prevent competing updates.
  SELECT * INTO g
  FROM public.games
  WHERE id = p_game_id
    AND status = 'active'
    AND move_number >= 2
    AND last_move_at IS NOT NULL
  FOR UPDATE SKIP LOCKED;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  -- Ignore games without enabled clocks.
  IF (to_jsonb(g)->>'clock_enabled')
     IS DISTINCT FROM 'true' THEN
    RETURN false;
  END IF;

  -- Determine whose turn it is.
  white_turn := g.move_number % 2 = 0;

  remaining := CASE
    WHEN white_turn THEN g.white_remaining_ms
    ELSE g.black_remaining_ms
  END;

  -- Check elapsed server time.
  IF remaining IS NULL OR
     extract(
       epoch FROM (clock_timestamp() - g.last_move_at)
     ) * 1000 < remaining
  THEN
    RETURN false;
  END IF;

  -- Check the opponent's mating material.
  drawn := public.timeout_material_draw(
    g.fen,
    CASE
      WHEN white_turn THEN 'b'
      ELSE 'w'
    END
  );

  -- Determine the result.
  score := CASE
    WHEN drawn THEN '1/2-1/2'
    WHEN white_turn THEN '0-1'
    ELSE '1-0'
  END;

  -- Update PGN result.
  history := replace(
    g.pgn,
    '[Result "*"]',
    '[Result "' || score || '"]'
  );

  history := regexp_replace(
    history,
    '[*][[:space:]]*$',
    score
  );

  -- Finish the game.
  UPDATE public.games
  SET
    status = 'finished',
    result = score,
    end_reason = CASE
      WHEN drawn THEN 'timeout_insufficient_material'
      ELSE 'timeout'
    END,
    draw_offered_by = NULL,
    pgn = history
  WHERE id = g.id
    AND status = 'active';

  RETURN FOUND;
END;
$$;

REVOKE EXECUTE ON FUNCTION
public.finish_expired_game(uuid)
FROM PUBLIC, anon, authenticated;

COMMIT;
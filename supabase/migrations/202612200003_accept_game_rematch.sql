-- S31_04_Accept_Game_Rematch
-- Only the authenticated game-control Edge Function supplies the verified actor.
BEGIN;

CREATE OR REPLACE FUNCTION public.accept_game_rematch(
  p_game_id uuid, p_actor uuid, p_version bigint
) RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  previous_game public.games%ROWTYPE;
  new_id uuid;
BEGIN
  SELECT * INTO previous_game
    FROM public.games
    WHERE id = p_game_id
      AND status IN ('finished', 'aborted')
      AND state_version = p_version
      AND white_id IS NOT NULL AND black_id IS NOT NULL
      AND p_actor IN (white_id, black_id)
      AND rematch_offered_by IN (white_id, black_id)
      AND rematch_offered_by <> p_actor
      AND rematch_game_id IS NULL
    FOR UPDATE;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  INSERT INTO public.games (
    white_id, black_id, status, initial_time_seconds, increment_seconds, rated
  ) VALUES (
    previous_game.black_id, previous_game.white_id, 'active',
    previous_game.initial_time_seconds, previous_game.increment_seconds,
    previous_game.rated
  ) RETURNING id INTO new_id;

  UPDATE public.games SET rematch_game_id = new_id, rematch_offered_by = NULL
    WHERE id = p_game_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Could not link rematch';
  END IF;
  RETURN new_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.accept_game_rematch(uuid,uuid,bigint)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_game_rematch(uuid,uuid,bigint)
  TO service_role;

COMMIT;

-- S36_05_Record_Game_Heartbeat
BEGIN;

CREATE TABLE public.game_heartbeats (
  game_id uuid NOT NULL
    REFERENCES public.games(id)
    ON DELETE CASCADE,

  user_id uuid NOT NULL
    REFERENCES auth.users(id)
    ON DELETE CASCADE,

  last_seen_at timestamptz NOT NULL
    DEFAULT clock_timestamp(),

  PRIMARY KEY (game_id, user_id)
);

ALTER TABLE public.game_heartbeats
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.game_heartbeats
FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.record_game_heartbeat(
  p_game_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  actor uuid := auth.uid();

BEGIN
  IF actor IS NULL THEN
    RETURN false;
  END IF;

  INSERT INTO public.game_heartbeats AS h (
    game_id,
    user_id
  )
  SELECT
    g.id,
    actor
  FROM public.games AS g
  WHERE g.id = p_game_id
    AND g.status = 'active'
    AND actor IN (g.white_id, g.black_id)

  ON CONFLICT (game_id, user_id)
  DO UPDATE
  SET last_seen_at = clock_timestamp()
  WHERE h.last_seen_at <=
    clock_timestamp() - interval '5 seconds';

  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION
public.record_game_heartbeat(uuid)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.record_game_heartbeat(uuid)
TO authenticated;

COMMIT;
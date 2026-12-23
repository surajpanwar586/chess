-- S36_07_Abort_Inactive_Game
BEGIN;

CREATE OR REPLACE FUNCTION public.abort_inactive_game(
  p_game_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  g public.games%ROWTYPE;

  cutoff timestamptz :=
    clock_timestamp() - interval '2 minutes';

  reason text;

BEGIN
  -- Lock eligible games.
  SELECT * INTO g
  FROM public.games
  WHERE id = p_game_id
    AND status IN ('waiting', 'active')
    AND move_number < 2
  FOR UPDATE SKIP LOCKED;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  -- Protect existing untimed games.
  IF (to_jsonb(g)->>'clock_enabled')
     IS DISTINCT FROM 'true' THEN
    RETURN false;
  END IF;

  -- Expire unused invitations after 24 hours.
  IF g.status = 'waiting' THEN

    IF g.created_at >
       clock_timestamp() - interval '24 hours' THEN
      RETURN false;
    END IF;

    reason := 'invite_expired';

  ELSE

    -- Allow time to reconnect.
    IF g.updated_at > cutoff THEN
      RETURN false;
    END IF;

    -- Lock existing heartbeat records.
    PERFORM 1
    FROM public.game_heartbeats
    WHERE game_id = g.id
    ORDER BY user_id
    FOR UPDATE;

    -- Continue if both players are active.
    IF (
      SELECT count(*)
      FROM public.game_heartbeats
      WHERE game_id = g.id
        AND user_id IN (g.white_id, g.black_id)
        AND last_seen_at > cutoff
    ) = 2 THEN
      RETURN false;
    END IF;

    reason := 'opening_abandoned';

  END IF;

  -- Abort without awarding a victory.
  UPDATE public.games
  SET
    status = 'aborted',
    result = NULL,
    end_reason = reason,
    draw_offered_by = NULL
  WHERE id = g.id;

  RETURN FOUND;
END;
$$;

REVOKE EXECUTE ON FUNCTION
public.abort_inactive_game(uuid)
FROM PUBLIC, anon, authenticated;

COMMIT;
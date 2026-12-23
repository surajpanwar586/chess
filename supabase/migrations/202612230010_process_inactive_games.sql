-- S36_08_Process_Inactive_Games
BEGIN;

CREATE OR REPLACE FUNCTION public.process_inactive_games()
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  item record;

  checked_at timestamptz := clock_timestamp();

  cutoff timestamptz :=
    checked_at - interval '2 minutes';

  changed integer := 0;

BEGIN

  -- Wait for permanent clock activation.
  IF NOT EXISTS (
    SELECT 1
    FROM pg_attribute
    WHERE attrelid = 'public.games'::regclass
      AND attname = 'clock_enabled'
      AND NOT attisdropped
  ) THEN
    RETURN 0;
  END IF;

  -- Find games requiring automatic processing.
  FOR item IN

    SELECT g.id, g.move_number
    FROM public.games g

    WHERE g.clock_enabled AND (

      -- Expired chess clocks.
      (
        g.status = 'active'
        AND g.move_number >= 2
        AND g.last_move_at IS NOT NULL

        AND extract(
          epoch FROM (checked_at - g.last_move_at)
        ) * 1000 >=

        CASE
          WHEN g.move_number % 2 = 0
          THEN g.white_remaining_ms
          ELSE g.black_remaining_ms
        END
      )

      OR

      -- Expired invitations.
      (
        g.status = 'waiting'
        AND g.created_at <=
          checked_at - interval '24 hours'
      )

      OR

      -- Abandoned opening positions.
      (
        g.status = 'active'
        AND g.move_number < 2
        AND g.updated_at <= cutoff

        AND (
          SELECT count(*)
          FROM public.game_heartbeats h

          WHERE h.game_id = g.id
            AND h.user_id IN (
              g.white_id,
              g.black_id
            )
            AND h.last_seen_at > cutoff
        ) < 2
      )
    )

    ORDER BY g.updated_at, g.id
    LIMIT 100
    FOR UPDATE OF g SKIP LOCKED

  LOOP

    IF item.move_number >= 2 THEN

      IF public.finish_expired_game(item.id) THEN
        changed := changed + 1;
      END IF;

    ELSIF public.abort_inactive_game(item.id) THEN

      changed := changed + 1;

    END IF;

  END LOOP;

  RETURN changed;

END;
$$;

REVOKE EXECUTE ON FUNCTION
public.process_inactive_games()
FROM PUBLIC, anon, authenticated;

COMMIT;
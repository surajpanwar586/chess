-- S35_04_Calculate_Game_Clocks
BEGIN;

CREATE OR REPLACE FUNCTION public.calculate_game_clocks()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  stamp timestamptz := clock_timestamp();
  moved boolean := NEW.move_number <> OLD.move_number;
  elapsed_ms bigint;
  balance bigint;
  white_turn boolean := OLD.move_number % 2 = 0;

BEGIN
  NEW.white_remaining_ms := OLD.white_remaining_ms;
  NEW.black_remaining_ms := OLD.black_remaining_ms;
  NEW.last_move_at := OLD.last_move_at;

  IF OLD.status <> 'active'
     OR OLD.white_remaining_ms IS NULL THEN
    RETURN NEW;
  END IF;

  IF NOT moved AND NEW.status = 'active' THEN
    RETURN NEW;
  END IF;

  IF moved THEN
    IF NEW.move_number <> OLD.move_number + 1 THEN
      RAISE EXCEPTION 'Invalid move number';
    END IF;

    NEW.last_move_at := stamp;
  END IF;

  IF OLD.move_number < 2
     OR OLD.last_move_at IS NULL THEN
    RETURN NEW;
  END IF;

  elapsed_ms := greatest(
    0,
    floor(
      extract(epoch FROM (stamp - OLD.last_move_at)) * 1000
    )::bigint
  );

  balance := CASE
    WHEN white_turn THEN OLD.white_remaining_ms
    ELSE OLD.black_remaining_ms
  END;

  balance := greatest(0, balance - elapsed_ms);

  IF moved THEN
    IF balance = 0 THEN
      RAISE EXCEPTION 'Clock expired'
        USING ERRCODE = 'PT409';
    END IF;

    balance := balance +
      OLD.increment_seconds::bigint * 1000;
  END IF;

  IF white_turn THEN
    NEW.white_remaining_ms := balance;
  ELSE
    NEW.black_remaining_ms := balance;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.calculate_game_clocks()
FROM PUBLIC, anon, authenticated;

COMMIT;
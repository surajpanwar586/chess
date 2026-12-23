-- S35_03_Add_Game_Clock_Fields
BEGIN;

ALTER TABLE public.games
  ADD COLUMN white_remaining_ms bigint
    CHECK (white_remaining_ms >= 0),

  ADD COLUMN black_remaining_ms bigint
    CHECK (black_remaining_ms >= 0),

  ADD COLUMN last_move_at timestamptz,

  ADD CONSTRAINT games_clock_pair_check CHECK (
    (white_remaining_ms IS NULL) =
    (black_remaining_ms IS NULL)
    AND (
      last_move_at IS NULL
      OR white_remaining_ms IS NOT NULL
    )
  );

CREATE FUNCTION public.initialize_game_clocks()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.white_remaining_ms :=
    NEW.initial_time_seconds::bigint * 1000;

  NEW.black_remaining_ms :=
    NEW.white_remaining_ms;

  NEW.last_move_at := NULL;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION
public.initialize_game_clocks()
FROM PUBLIC, anon, authenticated;

CREATE TRIGGER games_initialize_clocks
BEFORE INSERT ON public.games
FOR EACH ROW
EXECUTE FUNCTION public.initialize_game_clocks();

COMMIT;
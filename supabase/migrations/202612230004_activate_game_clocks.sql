-- S35_10_Activate_Game_Clocks

BEGIN;

-- Remove temporary development trigger.
DROP TRIGGER IF EXISTS games_clock_test_s35
ON public.games;

-- Preserve existing games as untimed.
ALTER TABLE public.games
ADD COLUMN clock_enabled boolean NOT NULL DEFAULT false;

-- Enable clocks for newly created games.
ALTER TABLE public.games
ALTER COLUMN clock_enabled SET DEFAULT true;

-- Calculate clock balances automatically.
CREATE TRIGGER games_calculate_clocks
BEFORE UPDATE ON public.games
FOR EACH ROW
WHEN (OLD.clock_enabled = true)
EXECUTE FUNCTION public.calculate_game_clocks();

COMMIT;
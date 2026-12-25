-- S51_01_Create_Puzzles
-- Source: https://database.lichess.org/#puzzles (CC0)
BEGIN;
CREATE TABLE public.puzzles (
  id text PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9]{5}$'),
  fen text NOT NULL UNIQUE CHECK (btrim(fen) <> ''),
  moves text NOT NULL CHECK (moves ~ '^[a-h][1-8][a-h][1-8][qrbn]?( [a-h][1-8][a-h][1-8][qrbn]?)*$'),
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5000),
  popularity integer NOT NULL CHECK (popularity BETWEEN -100 AND 100),
  plays integer NOT NULL CHECK (plays >= 0),
  themes text NOT NULL CHECK (btrim(themes) <> '')
);
COMMENT ON COLUMN public.puzzles.fen IS 'Position after the Lichess setup move. Solver to move.';
COMMENT ON COLUMN public.puzzles.moves IS 'Space-separated UCI solution. The setup move is excluded.';
CREATE INDEX puzzles_rating_idx ON public.puzzles (rating, id);
ALTER TABLE public.puzzles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.puzzles FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.puzzles TO service_role;
COMMIT;

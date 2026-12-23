-- S36_03_Timeout_Material_Draw
BEGIN;

CREATE OR REPLACE FUNCTION public.timeout_material_draw(
  p_fen text,
  p_side text
)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  board text := split_part(p_fen, ' ', 1);
  own text;
  piece text;
  pos integer := 0;
  shade integer;
  width integer;
  colors integer := 0;

BEGIN
  IF p_side IS NULL
     OR p_side NOT IN ('w', 'b')
     OR board IS NULL
     OR board !~ '^[KQRBNPkqrbnp1-8/]+$'
     OR length(
       regexp_replace(board, '[^K]', '', 'g')
     ) <> 1
     OR length(
       regexp_replace(board, '[^k]', '', 'g')
     ) <> 1 THEN

    RAISE EXCEPTION 'Invalid board or side';
  END IF;

  -- Read the board and identify bishop square colors.
  FOR i IN 1..length(board) LOOP

    piece := substr(board, i, 1);

    IF piece = '/' THEN

      IF pos % 9 <> 8 THEN
        RAISE EXCEPTION 'Invalid rank';
      END IF;

      pos := pos + 1;

    ELSE

      IF piece IN ('B', 'b') THEN
        shade := pos % 2;
        colors := colors | (1 << shade);
      END IF;

      width := CASE
        WHEN piece ~ '[1-8]' THEN piece::int
        ELSE 1
      END;

      IF pos % 9 + width > 8 THEN
        RAISE EXCEPTION 'Rank too long';
      END IF;

      pos := pos + width;

    END IF;

  END LOOP;

  IF pos <> 71 THEN
    RAISE EXCEPTION 'Invalid board length';
  END IF;

  -- Examine the player who still has time.
  own := CASE
    WHEN p_side = 'w' THEN
      regexp_replace(board, '[^QRBNP]', '', 'g')
    ELSE
      upper(
        regexp_replace(board, '[^qrbnp]', '', 'g')
      )
  END;

  -- King alone cannot checkmate.
  IF own = '' THEN
    RETURN true;
  END IF;

  -- Single knight without sufficient opposing material.
  IF own = 'N' THEN
    RETURN board !~ '[prbPRB]'
      AND length(
        regexp_replace(board, '[^nN]', '', 'g')
      ) = 1;
  END IF;

  -- Bishops restricted to one square color.
  RETURN own ~ '^B+$'
    AND board !~ '[nNpP]'
    AND colors <> 3;

END;
$$;

REVOKE EXECUTE ON FUNCTION
public.timeout_material_draw(text, text)
FROM PUBLIC, anon, authenticated;

COMMIT;
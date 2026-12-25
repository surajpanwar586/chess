-- S53_01_Puzzle_Ratings_And_Themes
BEGIN;

CREATE TABLE public.puzzle_ratings (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  rating integer NOT NULL DEFAULT 100 CHECK (rating >= 100),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  solved integer NOT NULL DEFAULT 0 CHECK (solved BETWEEN 0 AND attempts),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.puzzle_results (
  user_id uuid NOT NULL REFERENCES public.puzzle_ratings(user_id) ON DELETE CASCADE,
  puzzle_id text NOT NULL REFERENCES public.puzzles(id),
  correct boolean NOT NULL,
  rating_before integer NOT NULL CHECK (rating_before >= 100),
  rating_after integer NOT NULL CHECK (rating_after >= 100),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, puzzle_id)
);

ALTER TABLE public.puzzle_ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.puzzle_results ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.puzzle_ratings, public.puzzle_results
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON public.puzzle_ratings TO service_role;
GRANT SELECT, INSERT ON public.puzzle_results TO service_role;

-- Match exact Lichess tags, e.g. mate must not match mateIn2.
CREATE INDEX puzzles_theme_tokens_idx ON public.puzzles
  USING gin (string_to_array(themes, ' '));

-- Called only by the server. It supplies the verified account ID, or NULL for guests.
-- A null band selects a nearby rating. Explicit bands are numbered 0 through 4.
CREATE FUNCTION public.pick_training_puzzle(
  p_user_id uuid, p_band integer, p_theme text, p_recent text[]
) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  current_rating integer := 100;
  low_rating integer := 1;
  high_rating integer := 5000;
  selection jsonb;
BEGIN
  IF p_band IS NOT NULL AND p_band NOT BETWEEN 0 AND 4 THEN
    RAISE EXCEPTION 'Invalid difficulty';
  END IF;
  IF p_theme IS NOT NULL AND p_theme !~ '^[A-Za-z0-9]{1,64}$' THEN
    RAISE EXCEPTION 'Invalid theme';
  END IF;
  IF coalesce(cardinality(p_recent),0) > 20 THEN
    RAISE EXCEPTION 'Too many recent puzzles';
  END IF;
  IF p_user_id IS NOT NULL THEN
    SELECT coalesce((SELECT rating FROM public.puzzle_ratings WHERE user_id=p_user_id),100)
      INTO current_rating;
  END IF;
  IF p_band IS NOT NULL THEN
    low_rating := (ARRAY[1,1000,1400,1800,2200])[p_band+1];
    high_rating := (ARRAY[999,1399,1799,2199,5000])[p_band+1];
  END IF;

  SELECT jsonb_build_object('id', c.id, 'fen', c.fen, 'rating', c.rating,
    'playerRating', CASE WHEN p_user_id IS NOT NULL THEN current_rating END,
    'rated', p_user_id IS NOT NULL AND NOT c.seen)
  INTO selection
  FROM (
    SELECT p.id, p.fen, p.rating, r.puzzle_id IS NOT NULL AS seen
    FROM public.puzzles p
    LEFT JOIN public.puzzle_results r ON r.user_id=p_user_id AND r.puzzle_id=p.id
    WHERE p.rating BETWEEN low_rating AND high_rating
      AND (p_theme IS NULL OR string_to_array(p.themes,' ') @> ARRAY[p_theme])
      AND NOT (p.id = ANY(coalesce(p_recent, ARRAY[]::text[])))
    ORDER BY seen, CASE WHEN p_band IS NULL THEN abs(p.rating-current_rating) END, random()
    LIMIT 80
  ) c
  ORDER BY c.seen, random()
  LIMIT 1;
  RETURN selection;
END;
$$;

-- Only the Edge Function may submit a terminal verdict after checking the moves.
CREATE FUNCTION public.record_puzzle_result(
  p_user_id uuid, p_puzzle_id text, p_correct boolean
) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  difficulty integer;
  old_rating integer;
  new_rating integer;
  expected numeric;
BEGIN
  IF p_user_id IS NULL OR p_correct IS NULL THEN
    RAISE EXCEPTION 'Account and result required';
  END IF;
  SELECT rating INTO STRICT difficulty FROM public.puzzles WHERE id=p_puzzle_id;
  INSERT INTO public.puzzle_ratings(user_id) VALUES (p_user_id)
    ON CONFLICT (user_id) DO NOTHING;
  SELECT rating INTO STRICT old_rating FROM public.puzzle_ratings
    WHERE user_id=p_user_id FOR UPDATE;

  IF EXISTS (SELECT 1 FROM public.puzzle_results
             WHERE user_id=p_user_id AND puzzle_id=p_puzzle_id) THEN
    RETURN jsonb_build_object('recorded',false,'playerRating',old_rating,'delta',0);
  END IF;

  expected := 1 / (1 + power(10::numeric,(difficulty-old_rating)/400.0));
  new_rating := greatest(100, old_rating + round(32 *
    ((CASE WHEN p_correct THEN 1 ELSE 0 END) - expected))::integer);

  INSERT INTO public.puzzle_results(user_id,puzzle_id,correct,rating_before,rating_after)
    VALUES (p_user_id,p_puzzle_id,p_correct,old_rating,new_rating);
  UPDATE public.puzzle_ratings SET rating=new_rating, attempts=attempts+1,
    solved=solved+CASE WHEN p_correct THEN 1 ELSE 0 END, updated_at=clock_timestamp()
    WHERE user_id=p_user_id;
  RETURN jsonb_build_object('recorded',true,'playerRating',new_rating,'delta',new_rating-old_rating);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.pick_training_puzzle(uuid,integer,text,text[]),
  public.record_puzzle_result(uuid,text,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pick_training_puzzle(uuid,integer,text,text[]),
  public.record_puzzle_result(uuid,text,boolean) TO service_role;
COMMIT;

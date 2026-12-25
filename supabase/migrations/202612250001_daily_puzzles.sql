-- S54_01_Daily_Puzzles_And_Streaks
BEGIN;
CREATE TABLE public.daily_puzzles (
  puzzle_day date PRIMARY KEY,
  puzzle_id text NOT NULL REFERENCES public.puzzles(id)
);
CREATE TABLE public.daily_puzzle_solves (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  puzzle_day date NOT NULL REFERENCES public.daily_puzzles(puzzle_day),
  solved_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, puzzle_day)
);
ALTER TABLE public.daily_puzzles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_puzzle_solves ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.daily_puzzles, public.daily_puzzle_solves
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.daily_puzzles, public.daily_puzzle_solves TO service_role;

-- The first request fixes the day's puzzle. Concurrent requests read the same row.
-- Only the server supplies a completed ID, after checking the solution.
CREATE FUNCTION public.daily_puzzle_state(p_user_id uuid, p_completed_id text, p_day text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  today date := (statement_timestamp() AT TIME ZONE 'Asia/Kolkata')::date;
  chosen text;
  current_run integer := 0;
  best_run integer := 0;
  completed boolean := false;
BEGIN
  SELECT puzzle_id INTO chosen FROM public.daily_puzzles WHERE puzzle_day=today;
  IF chosen IS NULL THEN
    INSERT INTO public.daily_puzzles(puzzle_day,puzzle_id)
    SELECT today, p.id FROM public.puzzles p
    LEFT JOIN public.daily_puzzles d ON d.puzzle_id=p.id
    GROUP BY p.id
    ORDER BY max(d.puzzle_day) ASC NULLS FIRST, random()
    LIMIT 1 ON CONFLICT (puzzle_day) DO NOTHING;
    SELECT puzzle_id INTO STRICT chosen FROM public.daily_puzzles WHERE puzzle_day=today;
  END IF;

  IF p_completed_id IS NOT NULL THEN
    IF chosen IS DISTINCT FROM p_completed_id OR p_day IS DISTINCT FROM to_char(today,'YYYY-MM-DD') THEN
      RETURN jsonb_build_object('expired',true);
    END IF;
    IF p_user_id IS NOT NULL THEN
      INSERT INTO public.daily_puzzle_solves(user_id,puzzle_day)
      VALUES(p_user_id,today) ON CONFLICT DO NOTHING;
    END IF;
  END IF;

  IF p_user_id IS NOT NULL THEN
    WITH days AS (
      SELECT puzzle_day, puzzle_day - (row_number() OVER (ORDER BY puzzle_day))::int AS group_id
      FROM public.daily_puzzle_solves WHERE user_id=p_user_id AND puzzle_day<=today
    ), runs AS (
      SELECT max(puzzle_day) AS last_day, count(*) AS len FROM days GROUP BY group_id
    )
    SELECT coalesce(max(len) FILTER (WHERE last_day>=today-1),0),
           coalesce(max(len),0), coalesce(bool_or(last_day=today),false)
    INTO current_run,best_run,completed FROM runs;
  END IF;
  RETURN (SELECT jsonb_build_object('day',to_char(today,'YYYY-MM-DD'),
    'id',p.id,'fen',p.fen,'rating',p.rating,'completed',completed,
    'streak',current_run,'best',best_run,
    'remainingMs',ceil(extract(epoch FROM
      (((today+1)::timestamp AT TIME ZONE 'Asia/Kolkata') - statement_timestamp()))*1000))
    FROM public.puzzles p WHERE p.id=chosen);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.daily_puzzle_state(uuid,text,text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.daily_puzzle_state(uuid,text,text) TO service_role;
COMMIT;

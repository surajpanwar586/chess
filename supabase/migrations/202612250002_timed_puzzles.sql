-- S55_01_Timed_Puzzles
BEGIN;

-- One resumable round per account. Update both the score and the personal
-- best on each solve, even if the player closes the tab before the deadline.
CREATE TABLE public.timed_puzzles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  revision uuid NOT NULL DEFAULT gen_random_uuid(),
  minutes smallint CHECK (minutes IN (3,5)),
  deadline timestamptz,
  puzzle_id text REFERENCES public.puzzles(id),
  ply integer NOT NULL DEFAULT 0 CHECK (ply >= 0 AND ply % 2 = 0),
  seen text[] NOT NULL DEFAULT '{}',
  score integer NOT NULL DEFAULT 0 CHECK (score >= 0),
  mistakes integer NOT NULL DEFAULT 0 CHECK (mistakes BETWEEN 0 AND 3),
  best_three integer NOT NULL DEFAULT 0 CHECK (best_three >= 0),
  best_five integer NOT NULL DEFAULT 0 CHECK (best_five >= 0)
);

ALTER TABLE public.timed_puzzles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.timed_puzzles FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON public.timed_puzzles TO service_role;

-- Internal only. The Edge Function checks the line and strips the solution.
CREATE FUNCTION public.timed_puzzle_step(
  p_user_id uuid, p_action text, p_minutes integer, p_revision uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  r public.timed_puzzles%ROWTYPE;
  running boolean;
  starting boolean := false;
  advance boolean := false;
  changed boolean := false;
  target integer;
  remaining integer;
BEGIN
  IF p_action IS NULL OR p_action NOT IN ('status','start','correct','solved','wrong','end')
     OR p_user_id IS NULL THEN RAISE EXCEPTION 'Invalid request'; END IF;
  INSERT INTO public.timed_puzzles(user_id) VALUES (p_user_id)
    ON CONFLICT (user_id) DO NOTHING;
  SELECT * INTO STRICT r FROM public.timed_puzzles WHERE user_id=p_user_id FOR UPDATE;
  running := coalesce(r.deadline > clock_timestamp() AND r.mistakes < 3,false);

  IF p_action <> 'status' AND r.revision = p_revision THEN
    IF p_action = 'start' AND NOT running THEN
      IF p_minutes IS NULL OR p_minutes NOT IN (3,5) THEN RAISE EXCEPTION 'Invalid duration'; END IF;
      r.minutes := p_minutes;
      r.score := 0;
      r.mistakes := 0;
      r.seen := '{}';
      starting := true;
      advance := true;
      changed := true;
    ELSIF running AND p_action IN ('correct','solved','wrong','end') THEN
      changed := true;
      IF p_action = 'end' THEN
        r.deadline := clock_timestamp();
      ELSIF p_action = 'correct' THEN
        r.ply := r.ply + 2;
      ELSIF p_action = 'wrong' THEN
        r.mistakes := r.mistakes + 1;
        advance := r.mistakes < 3;
      ELSE
        r.score := r.score + 1;
        IF r.minutes = 3 THEN r.best_three := greatest(r.score,r.best_three);
        ELSE r.best_five := greatest(r.score,r.best_five); END IF;
        advance := true;
      END IF;
    END IF;
  END IF;

  IF advance THEN
    target := least(2400, 700 + 75 * r.score);
    SELECT p.id INTO STRICT r.puzzle_id FROM public.puzzles p
      ORDER BY (p.id = ANY(r.seen)), greatest(abs(p.rating-target)-180,0), random() LIMIT 1;
    r.seen := array_append(r.seen, r.puzzle_id);
    r.ply := 0;
    IF starting THEN r.deadline := clock_timestamp() + make_interval(mins => r.minutes); END IF;
  END IF;

  IF changed THEN
    r.revision := gen_random_uuid();
    UPDATE public.timed_puzzles SET revision=r.revision, minutes=r.minutes,
      deadline=r.deadline, puzzle_id=r.puzzle_id, ply=r.ply, seen=r.seen,
      score=r.score, mistakes=r.mistakes, best_three=r.best_three, best_five=r.best_five
      WHERE user_id=p_user_id;
  END IF;

  remaining := greatest(0, ceil(extract(epoch FROM (r.deadline-clock_timestamp()))*1000))::int;
  running := remaining > 0 AND r.mistakes < 3;
  RETURN jsonb_build_object(
    'revision',r.revision,'minutes',r.minutes,'score',r.score,'mistakes',r.mistakes,
    'bestThree',r.best_three,'bestFive',r.best_five,'remainingMs',remaining,
    'running',running,'changed',changed,'ply',r.ply,
    'position',CASE WHEN running THEN (SELECT jsonb_build_object(
      'id',p.id,'fen',p.fen,'rating',p.rating,'moves',p.moves
    ) FROM public.puzzles p WHERE p.id=r.puzzle_id) END
  );
END;
$$;
REVOKE EXECUTE ON FUNCTION public.timed_puzzle_step(uuid,text,integer,uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.timed_puzzle_step(uuid,text,integer,uuid) TO service_role;
COMMIT;

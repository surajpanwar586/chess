-- Session 102. Private progress, using the same calendar as daily puzzles.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE public.daily_visits (
  player uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  visited date NOT NULL,
  PRIMARY KEY (player,visited)
);
CREATE TABLE public.player_badges (
  player uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  badge text NOT NULL,
  unlocked timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player,badge)
);
ALTER TABLE public.daily_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_badges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.daily_visits,public.player_badges FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.record_daily_visit() RETURNS date
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  player_id uuid:=auth.uid();
  today date:=(statement_timestamp() AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
  IF player_id IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  INSERT INTO public.daily_visits VALUES(player_id,today) ON CONFLICT DO NOTHING;
  RETURN today;
END $$;

-- Reconcile on demand so existing wins and solves count without changing game transactions.
CREATE FUNCTION public.my_achievements() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  player_id uuid:=auth.uid();
  today date:=public.record_daily_visit();
  wins integer;
  solves integer;
  streak integer;
  best integer;
  awards jsonb;
BEGIN
  SELECT count(*) INTO wins FROM public.games
  WHERE status='finished' AND ((white_id=player_id AND result='1-0')
    OR (black_id=player_id AND result='0-1'));

  SELECT count(*) INTO solves FROM (
    SELECT puzzle_id FROM public.puzzle_results WHERE user_id=player_id AND correct
    UNION
    SELECT p.puzzle_id FROM public.daily_puzzle_solves s JOIN public.daily_puzzles p USING(puzzle_day)
      WHERE s.user_id=player_id
  ) solved;

  WITH days AS (
    SELECT visited,visited-(row_number() OVER (ORDER BY visited))::integer AS grp
    FROM public.daily_visits WHERE player=player_id AND visited<=today
  ), runs AS (
    SELECT max(visited) AS last_day,count(*) AS length FROM days GROUP BY grp
  )
  SELECT max(length) FILTER (WHERE last_day=today),max(length) INTO streak,best FROM runs;

  INSERT INTO public.player_badges(player,badge)
  SELECT player_id,key FROM (VALUES
    ('win_1',wins>=1),('win_10',wins>=10),('win_50',wins>=50),
    ('solve_1',solves>=1),('solve_10',solves>=10),('solve_100',solves>=100),
    ('visit_1',best>=1),('visit_7',best>=7),('visit_30',best>=30)
  ) AS milestones(key,earned) WHERE earned
  ON CONFLICT DO NOTHING;

  SELECT jsonb_object_agg(badge,unlocked) INTO awards FROM public.player_badges WHERE player=player_id;
  RETURN jsonb_build_object('wins',wins,'solves',solves,'streak',streak,'best',best,'awards',awards);
END $$;
REVOKE ALL ON FUNCTION public.record_daily_visit(),public.my_achievements() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_daily_visit(),public.my_achievements() TO authenticated;
COMMIT;

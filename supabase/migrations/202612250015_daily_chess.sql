-- S68_02_Daily_Chess
BEGIN;
SET LOCAL lock_timeout='5s';

ALTER TABLE public.games
  ADD COLUMN daily_days integer CHECK (daily_days IN (1,3,7)),
  ADD COLUMN move_deadline timestamptz,
  ADD CONSTRAINT daily_clock_mode CHECK (daily_days IS NULL OR
    (NOT clock_enabled AND NOT rated AND increment_seconds=0 AND initial_time_seconds=daily_days*86400)),
  ADD CONSTRAINT daily_active_deadline CHECK
    ((move_deadline IS NOT NULL) = (daily_days IS NOT NULL AND status='active'));

CREATE INDEX games_daily_due ON public.games(move_deadline)
  WHERE daily_days IS NOT NULL AND status='active';
CREATE INDEX games_daily_waiting ON public.games(created_at)
  WHERE daily_days IS NOT NULL AND status='waiting';

-- Run after initialization. Daily games use the deadline, never the live balances.
CREATE FUNCTION public.daily_chess_clock() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE
  stamp timestamptz := clock_timestamp();
  renew boolean := TG_OP='INSERT';
BEGIN
  IF TG_OP='UPDATE' AND OLD.daily_days IS DISTINCT FROM NEW.daily_days THEN
    RAISE EXCEPTION 'Cannot change game mode';
  END IF;
  IF NEW.daily_days IS NULL THEN RETURN NEW; END IF;
  NEW.white_remaining_ms:=NULL;
  NEW.black_remaining_ms:=NULL;
  NEW.last_move_at:=NULL;
  NEW.move_deadline:=NULL;
  IF TG_OP='UPDATE' THEN
    IF OLD.status='waiting' AND NEW.status='active' AND OLD.created_at<=stamp-interval '24 hours' THEN
      RAISE EXCEPTION 'Invitation expired' USING ERRCODE='PT409';
    END IF;
    IF OLD.status='active' AND stamp>=OLD.move_deadline THEN
      IF NEW.status IS DISTINCT FROM 'finished' OR NEW.end_reason IS DISTINCT FROM 'daily_timeout'
        OR NEW.move_number<>OLD.move_number
        OR NEW.result IS DISTINCT FROM (CASE WHEN OLD.move_number%2=0 THEN '0-1' ELSE '1-0' END) THEN
        RAISE EXCEPTION 'Daily deadline passed' USING ERRCODE='PT409';
      END IF;
    END IF;
    IF NEW.move_number<>OLD.move_number AND NEW.move_number<>OLD.move_number+1 THEN
      RAISE EXCEPTION 'Invalid daily move number';
    END IF;
    renew:=OLD.status<>'active' OR NEW.move_number<>OLD.move_number;
  END IF;
  IF NEW.status='active' THEN
    IF renew THEN
      NEW.move_deadline:=stamp+NEW.daily_days*interval '24 hours';
    ELSE
      NEW.move_deadline:=OLD.move_deadline;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.daily_chess_clock() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER games_set_daily_clock BEFORE INSERT OR UPDATE ON public.games
  FOR EACH ROW EXECUTE FUNCTION public.daily_chess_clock();

CREATE FUNCTION public.create_daily_invite(p_days integer) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE me uuid:=auth.uid(); gid uuid;
BEGIN
  IF me IS NULL OR coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'is_anonymous','false')='true'
    OR NOT EXISTS(SELECT FROM public.profiles WHERE id=me) THEN
    RAISE EXCEPTION 'Sign in with your account';
  END IF;
  IF p_days IS NULL OR p_days NOT IN (1,3,7) THEN RAISE EXCEPTION 'Choose 1, 3 or 7 days'; END IF;
  INSERT INTO public.games(white_id,status,daily_days,initial_time_seconds,increment_seconds,clock_enabled,rated)
    VALUES(me,'waiting',p_days,p_days*86400,0,false,false) RETURNING id INTO gid;
  RETURN gid;
END;
$$;
REVOKE ALL ON FUNCTION public.create_daily_invite(integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_daily_invite(integer) TO authenticated;

-- Keep the existing rematch checks and copy the daily mode when colours reverse.
CREATE OR REPLACE FUNCTION public.accept_game_rematch(
  p_game_id uuid, p_actor uuid, p_version bigint
) RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  previous_game public.games%ROWTYPE;
  new_id uuid;
BEGIN
  SELECT * INTO previous_game
    FROM public.games
    WHERE id = p_game_id
      AND status IN ('finished', 'aborted')
      AND state_version = p_version
      AND white_id IS NOT NULL AND black_id IS NOT NULL
      AND p_actor IN (white_id, black_id)
      AND rematch_offered_by IN (white_id, black_id)
      AND rematch_offered_by <> p_actor
      AND rematch_game_id IS NULL
    FOR UPDATE;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  INSERT INTO public.games (
    white_id, black_id, status, initial_time_seconds, increment_seconds, rated, daily_days, clock_enabled
  ) VALUES (
    previous_game.black_id, previous_game.white_id, 'active',
    previous_game.initial_time_seconds, previous_game.increment_seconds,
    previous_game.rated, previous_game.daily_days, previous_game.daily_days IS NULL
  ) RETURNING id INTO new_id;

  UPDATE public.games SET rematch_game_id = new_id, rematch_offered_by = NULL
    WHERE id = p_game_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Could not link rematch';
  END IF;
  RETURN new_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.accept_game_rematch(uuid,uuid,bigint)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_game_rematch(uuid,uuid,bigint)
  TO service_role;

CREATE FUNCTION public.process_daily_chess() RETURNS integer
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE changed integer;
BEGIN
  WITH due AS (
    SELECT id FROM public.games
    WHERE daily_days IS NOT NULL AND (
      (status='active' AND move_deadline<=statement_timestamp()) OR
      (status='waiting' AND created_at<=statement_timestamp()-interval '24 hours'))
    ORDER BY coalesce(move_deadline,created_at+interval '24 hours'),id
    LIMIT 100 FOR UPDATE SKIP LOCKED
  )
  UPDATE public.games g SET
    status=CASE WHEN g.status='waiting' THEN 'aborted' ELSE 'finished' END,
    result=CASE WHEN g.status='waiting' THEN NULL WHEN g.move_number%2=0 THEN '0-1' ELSE '1-0' END,
    end_reason=CASE WHEN g.status='waiting' THEN 'invite_expired' ELSE 'daily_timeout' END,
    draw_offered_by=NULL
  FROM due WHERE g.id=due.id;
  GET DIAGNOSTICS changed=ROW_COUNT;
  RETURN changed;
END;
$$;
REVOKE ALL ON FUNCTION public.process_daily_chess() FROM PUBLIC,anon,authenticated,service_role;
SELECT cron.schedule('chess-daily-deadlines','* * * * *','SELECT public.process_daily_chess();');
NOTIFY pgrst,'reload schema';
COMMIT;

SELECT
 (SELECT count(*) FROM information_schema.columns WHERE table_schema='public'
   AND table_name='games' AND column_name IN ('daily_days','move_deadline')) AS daily_columns,
 EXISTS(SELECT FROM pg_trigger WHERE tgrelid='public.games'::regclass
   AND tgname='games_set_daily_clock' AND tgenabled='O') AS trigger_enabled,
 EXISTS(SELECT FROM cron.job WHERE jobname='chess-daily-deadlines' AND active) AS scheduler_active,
 has_function_privilege('authenticated','public.create_daily_invite(integer)','EXECUTE') AS player_can_create,
 has_function_privilege('anon','public.create_daily_invite(integer)','EXECUTE') AS guest_can_create,
 has_function_privilege('authenticated','public.process_daily_chess()','EXECUTE') AS player_can_expire;

-- The initial clock rollout paused cleanup. Enable it on empty installations
-- only. A populated restore needs operator review before clocks run again.
DO $$
DECLARE
  cleanup_id bigint;
BEGIN
  IF EXISTS (SELECT 1 FROM public.games) THEN RETURN; END IF;
  SELECT jobid INTO cleanup_id FROM cron.job
  WHERE jobname = 'chess-game-cleanup' AND NOT active;
  IF cleanup_id IS NOT NULL THEN
    PERFORM cron.alter_job(cleanup_id, active := true);
  END IF;
END;
$$;

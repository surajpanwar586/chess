-- S36_09_Schedule_Game_Cleanup
BEGIN;

DO $$
DECLARE
  cleanup_job_id bigint;
BEGIN

  SELECT cron.schedule(
    'chess-game-cleanup',
    '10 seconds',
    'SELECT public.process_inactive_games();'
  )
  INTO cleanup_job_id;

  -- Pause until permanent clock activation.
  PERFORM cron.alter_job(
    cleanup_job_id,
    active := false
  );

END;
$$;

COMMIT;

-- Verify scheduler configuration.
SELECT
  jobid,
  jobname,
  schedule,
  active,
  command
FROM cron.job
WHERE jobname = 'chess-game-cleanup';
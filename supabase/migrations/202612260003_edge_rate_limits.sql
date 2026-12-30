-- S72_07_Edge_Rate_Limits
BEGIN;
SET LOCAL lock_timeout='5s';

CREATE TABLE public.edge_rate_limits (
  scope text NOT NULL,
  subject text NOT NULL,
  next_at timestamptz NOT NULL,
  PRIMARY KEY(scope,subject)
);
ALTER TABLE public.edge_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.edge_rate_limits FROM PUBLIC,anon,authenticated,service_role;

-- Return zero on admission or a conservative retry interval in seconds.
-- One virtual schedule per account and scope, with a bounded initial burst.
CREATE FUNCTION public.take_edge_request(p_scope text, p_user uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  spacing interval;
  burst integer;
  stamp timestamptz := clock_timestamp();
BEGIN
  IF p_user IS NULL AND p_scope IS DISTINCT FROM 'puzzles' THEN
    RAISE EXCEPTION 'Account required';
  END IF;
  CASE p_scope
    WHEN 'invite-create' THEN spacing:='10 seconds'; burst:=5;
    WHEN 'invite-join' THEN spacing:='2 seconds'; burst:=10;
    WHEN 'control' THEN spacing:='1 second'; burst:=12;
    WHEN 'move' THEN spacing:='200 milliseconds'; burst:=30;
    WHEN 'search-start' THEN spacing:='3 seconds'; burst:=6;
    WHEN 'search-poll' THEN spacing:='500 milliseconds'; burst:=12;
    WHEN 'search-cancel' THEN spacing:='1 second'; burst:=8;
    WHEN 'puzzles' THEN
      IF p_user IS NULL THEN spacing:='50 milliseconds'; burst:=60;
      ELSE spacing:='250 milliseconds'; burst:=20; END IF;
    ELSE RAISE EXCEPTION 'Unknown request scope';
  END CASE;

  INSERT INTO public.edge_rate_limits AS r(scope,subject,next_at)
    VALUES(p_scope,coalesce(p_user::text,'guest'),stamp+spacing)
  ON CONFLICT(scope,subject) DO UPDATE
    SET next_at=greatest(stamp,r.next_at)+spacing
    WHERE r.next_at <= stamp+spacing*(burst-1);
  IF FOUND THEN RETURN 0; END IF;
  RETURN greatest(1,ceil(extract(epoch FROM spacing))::integer);
END;
$$;
REVOKE ALL ON FUNCTION public.take_edge_request(text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.take_edge_request(text,uuid) TO service_role;

-- Only delete fully replenished buckets. No request bodies or tokens are stored.
SELECT cron.schedule('chess-rate-limit-cleanup','17 3 * * *',
  $job$DELETE FROM public.edge_rate_limits WHERE next_at < now()-interval '1 day'$job$);
COMMIT;

SELECT c.relrowsecurity AS rls_enabled,
  has_function_privilege('service_role','public.take_edge_request(text,uuid)','EXECUTE') server_execute,
  has_function_privilege('authenticated','public.take_edge_request(text,uuid)','EXECUTE') player_execute,
  has_function_privilege('anon','public.take_edge_request(text,uuid)','EXECUTE') guest_execute,
  has_table_privilege('authenticated',c.oid,'SELECT') player_read,
  EXISTS(SELECT FROM cron.job WHERE jobname='chess-rate-limit-cleanup' AND active) cleanup_active
FROM pg_class c WHERE c.oid='public.edge_rate_limits'::regclass;

BEGIN;

CREATE OR REPLACE FUNCTION public.game_server_time_ms()
RETURNS bigint
LANGUAGE sql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT floor(
    extract(epoch FROM clock_timestamp()) * 1000
  )::bigint;
$$;

REVOKE EXECUTE ON FUNCTION
public.game_server_time_ms()
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION
public.game_server_time_ms()
TO authenticated;

COMMIT;
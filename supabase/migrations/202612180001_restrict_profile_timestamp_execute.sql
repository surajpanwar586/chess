-- Session 26: restrict direct execution of the profile timestamp trigger.
BEGIN;
REVOKE EXECUTE ON FUNCTION public.update_profile_timestamp()
FROM PUBLIC, anon, authenticated;
COMMIT;

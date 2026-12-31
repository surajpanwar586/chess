-- Only the database event trigger needs this helper. Keep the service role's existing access.
do $$
begin
  if exists (
    select 1 from pg_catalog.pg_event_trigger e
    join pg_catalog.pg_proc p on p.oid=e.evtfoid
    where p.oid=to_regprocedure('public.rls_auto_enable()')
      and p.prorettype='event_trigger'::regtype and e.evtname='ensure_rls'
  ) then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
    grant execute on function public.rls_auto_enable() to service_role;
  end if;
end $$;

-- Automatic profile creation and avatar-only updates must still work.
create function public.require_profile_username() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if nullif(btrim(new.username), '') is null then
    raise exception 'Choose a username before saving your profile.' using errcode='23514';
  end if;
  return new;
end;
$$;
revoke all on function public.require_profile_username() from public, anon, authenticated;
create trigger require_username_on_details
before update of username, display_name, country, bio on public.profiles
for each row execute function public.require_profile_username();

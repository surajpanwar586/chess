-- S60_02_Friends
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE public.friendships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  requested_at timestamptz NOT NULL DEFAULT now(),
  accepted_at timestamptz,
  CHECK (requester_id <> recipient_id)
);
-- A pending request and an accepted friendship share one row.
CREATE UNIQUE INDEX friendships_unique_pair ON public.friendships
  (least(requester_id, recipient_id), greatest(requester_id, recipient_id));
CREATE INDEX friendships_sent ON public.friendships(requester_id);
CREATE INDEX friendships_received ON public.friendships(recipient_id);

CREATE TABLE public.user_presence (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_presence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.friendships, public.user_presence
  FROM PUBLIC, anon, authenticated, service_role;

-- The caller can only refresh their own timestamp.
CREATE FUNCTION public.friend_heartbeat() RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = ''
AS $$
  INSERT INTO public.user_presence(user_id, last_seen_at)
  SELECT p.id, now() FROM public.profiles p WHERE p.id = auth.uid()
  ON CONFLICT (user_id) DO UPDATE SET last_seen_at = excluded.last_seen_at
    WHERE public.user_presence.last_seen_at < now() - interval '15 seconds';
$$;

-- For request, p_id identifies a profile. All other actions use a relationship ID
-- so a stale action cannot affect a later request between the same accounts.
CREATE FUNCTION public.friend_action(p_action text, p_id uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  me uuid := auth.uid();
BEGIN
  IF me IS NULL OR p_id IS NULL THEN RAISE EXCEPTION 'Sign in and select a player.'; END IF;
  CASE p_action
    WHEN 'request' THEN
      IF me = p_id THEN RAISE EXCEPTION 'You cannot add yourself.'; END IF;
      INSERT INTO public.friendships(requester_id, recipient_id)
        SELECT me, p.id FROM public.profiles p WHERE p.id = p_id
        ON CONFLICT DO NOTHING;
      IF NOT FOUND THEN RETURN 'unavailable'; END IF;
    WHEN 'accept' THEN
      UPDATE public.friendships SET accepted_at = now()
      WHERE id = p_id AND recipient_id = me AND accepted_at IS NULL;
    WHEN 'decline' THEN
      DELETE FROM public.friendships
      WHERE id = p_id AND recipient_id = me AND accepted_at IS NULL;
    WHEN 'cancel' THEN
      DELETE FROM public.friendships
      WHERE id = p_id AND requester_id = me AND accepted_at IS NULL;
    WHEN 'remove' THEN
      DELETE FROM public.friendships
      WHERE id = p_id AND me IN (requester_id, recipient_id) AND accepted_at IS NOT NULL;
    ELSE RAISE EXCEPTION 'Unknown friend action.';
  END CASE;
  IF NOT FOUND THEN RETURN 'unavailable'; END IF;
  RETURN 'ok';
END;
$$;

-- Empty search returns my friends and pending requests. A search of 2-40
-- characters finds other profiles by literal username or display name.
CREATE FUNCTION public.friend_directory(p_query text DEFAULT '')
RETURNS TABLE (
  player_id uuid, username text, display_name text, friendship_id uuid,
  relationship text, online boolean
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  me uuid := auth.uid();
  term text := lower(btrim(coalesce(p_query, '')));
BEGIN
  IF me IS NULL OR length(term) = 1 OR length(term) > 40 THEN RETURN; END IF;
  RETURN QUERY
  WITH mine AS (
    SELECT f.id, f.requester_id, f.accepted_at,
      CASE WHEN f.requester_id = me THEN f.recipient_id ELSE f.requester_id END AS other_id
    FROM public.friendships f WHERE me IN (f.requester_id, f.recipient_id)
  )
  SELECT p.id, p.username::text, p.display_name::text, m.id,
    CASE WHEN m.accepted_at IS NOT NULL THEN 'friends'
         WHEN m.requester_id = me THEN 'outgoing'
         WHEN m.id IS NOT NULL THEN 'incoming' ELSE 'none' END,
    CASE WHEN m.accepted_at IS NOT NULL
      THEN coalesce(u.last_seen_at > now() - interval '90 seconds',false) END
  FROM public.profiles p
  LEFT JOIN mine m ON m.other_id = p.id
  LEFT JOIN public.user_presence u ON m.accepted_at IS NOT NULL AND u.user_id = p.id
  WHERE p.id <> me AND (
    (term = '' AND m.id IS NOT NULL) OR
    (term <> '' AND (strpos(lower(p.username),term) > 0
      OR strpos(lower(p.display_name),term) > 0))
  )
  ORDER BY (lower(p.username) = term) DESC NULLS LAST,
    lower(coalesce(p.display_name,p.username,'')), p.id
  LIMIT CASE WHEN term = '' THEN NULL ELSE 20 END;
END;
$$;

REVOKE ALL ON FUNCTION public.friend_heartbeat(), public.friend_action(text,uuid),
  public.friend_directory(text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.friend_heartbeat(), public.friend_action(text,uuid),
  public.friend_directory(text) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;

SELECT
  (SELECT count(*) FROM public.friendships) AS relationships,
  (SELECT count(*) FROM public.profiles WHERE nullif(btrim(username),'') IS NOT NULL
    OR nullif(btrim(display_name),'') IS NOT NULL) AS named_profiles,
  has_function_privilege('authenticated','public.friend_directory(text)','EXECUTE') AS player_search,
  has_function_privilege('anon','public.friend_directory(text)','EXECUTE') AS guest_search,
  has_table_privilege('authenticated','public.friendships','INSERT') AS direct_insert,
  has_table_privilege('authenticated','public.user_presence','SELECT') AS raw_presence;

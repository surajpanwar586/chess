-- S64_02_Notifications
BEGIN;
SET LOCAL lock_timeout = '5s';

-- One current alert per recipient, event kind and source. No message bodies.
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('friend_request','challenge','message','turn')),
  target_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz,
  read_at timestamptz,
  UNIQUE (recipient_id,kind,target_id),
  CHECK (recipient_id <> actor_id)
);
CREATE INDEX notifications_recent ON public.notifications(recipient_id,created_at DESC);
CREATE INDEX notifications_source ON public.notifications(target_id,kind);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.notifications FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.notifications TO authenticated;
CREATE POLICY own_notifications ON public.notifications FOR SELECT TO authenticated
  USING (recipient_id = (SELECT auth.uid()) AND (expires_at IS NULL OR expires_at > now()));

-- Trigger code takes identity and event targets only from server records.
CREATE FUNCTION public.sync_chess_notifications() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  dest uuid;
  actor uuid;
  source_id uuid;
  category text;
  expiry timestamptz;
BEGIN
  IF TG_TABLE_NAME='friendships' THEN
    IF TG_OP='DELETE' THEN
      DELETE FROM public.notifications WHERE target_id=OLD.id AND kind IN ('friend_request','message');
      RETURN OLD;
    END IF;
    IF NEW.accepted_at IS NOT NULL THEN
      DELETE FROM public.notifications WHERE target_id=NEW.id AND kind='friend_request';
      RETURN NEW;
    END IF;
    dest:=NEW.recipient_id; actor:=NEW.requester_id;
    source_id:=NEW.id; category:='friend_request';

  ELSIF TG_TABLE_NAME='friend_challenges' THEN
    IF TG_OP<>'INSERT' THEN
      DELETE FROM public.notifications WHERE kind='challenge' AND target_id=OLD.id;
      IF TG_OP='DELETE' THEN RETURN OLD; END IF;
    END IF;
    IF NEW.game_id IS NOT NULL OR NEW.expires_at<=clock_timestamp() THEN RETURN NEW; END IF;
    SELECT CASE WHEN f.requester_id=NEW.sender_id THEN f.recipient_id ELSE f.requester_id END
      INTO dest FROM public.friendships f
      WHERE f.id=NEW.friendship_id AND f.accepted_at IS NOT NULL
        AND NEW.sender_id IN (f.requester_id,f.recipient_id);
    actor:=NEW.sender_id; source_id:=NEW.id; category:='challenge'; expiry:=NEW.expires_at;

  ELSIF TG_TABLE_NAME='private_messages' THEN
    dest:=NEW.recipient_id; actor:=NEW.sender_id;
    source_id:=NEW.friendship_id; category:='message';

  ELSIF TG_TABLE_NAME='message_blocks' THEN
    DELETE FROM public.notifications WHERE kind='message'
      AND ((recipient_id=NEW.owner_id AND actor_id=NEW.blocked_id)
        OR (recipient_id=NEW.blocked_id AND actor_id=NEW.owner_id));
    RETURN NEW;

  ELSIF TG_TABLE_NAME='games' THEN
    IF TG_OP='UPDATE' AND OLD.status IS NOT DISTINCT FROM NEW.status
      AND OLD.move_number IS NOT DISTINCT FROM NEW.move_number
      AND OLD.white_id IS NOT DISTINCT FROM NEW.white_id
      AND OLD.black_id IS NOT DISTINCT FROM NEW.black_id THEN RETURN NEW; END IF;
    IF TG_OP<>'INSERT' THEN
      DELETE FROM public.notifications WHERE kind='turn' AND target_id=OLD.id;
      IF TG_OP='DELETE' THEN RETURN OLD; END IF;
    END IF;
    IF NEW.status<>'active' THEN RETURN NEW; END IF;
    IF NEW.move_number % 2 = 0 THEN
      dest:=NEW.white_id; actor:=NEW.black_id;
    ELSE
      dest:=NEW.black_id; actor:=NEW.white_id;
    END IF;
    category:='turn'; source_id:=NEW.id;
  ELSE
    RAISE EXCEPTION 'Unexpected notification source';
  END IF;

  IF dest IS NULL OR actor IS NULL OR dest=actor THEN RETURN NEW; END IF;
  INSERT INTO public.notifications(recipient_id,actor_id,kind,target_id,expires_at)
    VALUES(dest,actor,category,source_id,expiry)
    ON CONFLICT (recipient_id,kind,target_id) DO UPDATE SET
      id=excluded.id,actor_id=excluded.actor_id,created_at=excluded.created_at,
      expires_at=excluded.expires_at,read_at=NULL;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.sync_chess_notifications() FROM PUBLIC,anon,authenticated,service_role;

CREATE TRIGGER notify_friendship AFTER INSERT OR UPDATE OF accepted_at OR DELETE ON public.friendships
  FOR EACH ROW EXECUTE FUNCTION public.sync_chess_notifications();
CREATE TRIGGER notify_friend_challenge AFTER INSERT OR UPDATE OR DELETE ON public.friend_challenges
  FOR EACH ROW EXECUTE FUNCTION public.sync_chess_notifications();
CREATE TRIGGER notify_private_message AFTER INSERT ON public.private_messages
  FOR EACH ROW EXECUTE FUNCTION public.sync_chess_notifications();
CREATE TRIGGER notify_message_block AFTER INSERT ON public.message_blocks
  FOR EACH ROW EXECUTE FUNCTION public.sync_chess_notifications();
CREATE TRIGGER notify_game_turn AFTER INSERT OR UPDATE OF status,move_number,white_id,black_id OR DELETE ON public.games
  FOR EACH ROW EXECUTE FUNCTION public.sync_chess_notifications();

-- No historical message or game notifications. Include outstanding social requests.
INSERT INTO public.notifications(recipient_id,actor_id,kind,target_id,created_at)
  SELECT recipient_id,requester_id,'friend_request',id,requested_at
  FROM public.friendships WHERE accepted_at IS NULL ON CONFLICT DO NOTHING;
INSERT INTO public.notifications(recipient_id,actor_id,kind,target_id,expires_at)
  SELECT CASE WHEN f.requester_id=c.sender_id THEN f.recipient_id ELSE f.requester_id END,
    c.sender_id,'challenge',c.id,c.expires_at
  FROM public.friend_challenges c JOIN public.friendships f ON f.id=c.friendship_id
  WHERE f.accepted_at IS NOT NULL AND c.game_id IS NULL AND c.expires_at>now()
  ON CONFLICT DO NOTHING;

CREATE FUNCTION public.chess_notifications()
RETURNS TABLE (id uuid, kind text, target_id uuid, actor_name text,
  created_at timestamptz, expires_at timestamptz, read_at timestamptz, unread_count bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT n.id,n.kind,n.target_id,
    coalesce(nullif(btrim(p.display_name),''),nullif(btrim(p.username),''),'Player'),
    n.created_at,n.expires_at,n.read_at,count(*) FILTER (WHERE n.read_at IS NULL) OVER ()
  FROM public.notifications n LEFT JOIN public.profiles p ON p.id=n.actor_id
  WHERE n.recipient_id=auth.uid() AND (n.expires_at IS NULL OR n.expires_at>now())
  ORDER BY (n.read_at IS NULL) DESC,n.created_at DESC,n.id LIMIT 50;
$$;

-- A null ID deliberately marks all current notifications read.
CREATE FUNCTION public.read_chess_notifications(p_id uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE affected integer;
BEGIN
  UPDATE public.notifications SET read_at=clock_timestamp()
    WHERE recipient_id=auth.uid() AND read_at IS NULL AND (p_id IS NULL OR id=p_id)
      AND (expires_at IS NULL OR expires_at>now());
  GET DIAGNOSTICS affected = ROW_COUNT;
  RETURN affected;
END;
$$;

REVOKE ALL ON FUNCTION public.chess_notifications(),public.read_chess_notifications(uuid)
  FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.chess_notifications(),public.read_chess_notifications(uuid)
  TO authenticated;
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
NOTIFY pgrst, 'reload schema';
COMMIT;

SELECT (SELECT relrowsecurity FROM pg_class WHERE oid='public.notifications'::regclass) AS rls_enabled,
  EXISTS(SELECT FROM pg_publication_tables WHERE pubname='supabase_realtime'
    AND schemaname='public' AND tablename='notifications') AS realtime_enabled,
  (SELECT count(*) FROM pg_trigger WHERE tgfoid='public.sync_chess_notifications()'::regprocedure
    AND tgenabled='O') AS enabled_triggers,
  has_function_privilege('authenticated','public.chess_notifications()','EXECUTE') AS player_can_view,
  has_function_privilege('anon','public.chess_notifications()','EXECUTE') AS guest_can_view,
  has_table_privilege('authenticated','public.notifications','INSERT') AS direct_insert,
  has_table_privilege('authenticated','public.notifications','UPDATE') AS direct_update;

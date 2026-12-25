-- S62_01_Private_Messages
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE public.private_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Keep past messages if the friendship row is removed. Sending requires a current friendship.
  friendship_id uuid NOT NULL,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1000 AND body ~ '[^[:space:]]'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (sender_id <> recipient_id)
);
CREATE INDEX private_messages_thread ON public.private_messages(friendship_id,created_at DESC,id DESC);
CREATE INDEX private_messages_sender ON public.private_messages(sender_id,created_at DESC);
CREATE INDEX private_messages_recipient ON public.private_messages(recipient_id,created_at DESC);

-- A message block survives removing and re-adding a friend.
CREATE TABLE public.message_blocks (
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(owner_id,blocked_id),
  CHECK (owner_id <> blocked_id)
);
-- Keep the reported text for moderation even after the friendship ends.
CREATE TABLE public.message_reports (
  message_id uuid PRIMARY KEY,
  reporter_id uuid NOT NULL,
  reported_id uuid NOT NULL,
  reason text NOT NULL CHECK (reason IN ('spam','harassment','inappropriate','other')),
  message_body text NOT NULL,
  sent_at timestamptz NOT NULL,
  reported_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.private_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.private_messages,public.message_blocks,public.message_reports
  FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.private_messages TO authenticated;
CREATE POLICY read_own_messages ON public.private_messages FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) IN (sender_id,recipient_id));

-- Only the server derives the other player from an accepted friendship.
-- Lock the same row for sending, blocking, unblocking and unfriending.
CREATE FUNCTION public.private_chat(p_friendship uuid, p_action text, p_body text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  me uuid := auth.uid();
  peer uuid;
  mine boolean;
  theirs boolean;
  msg uuid;
BEGIN
  IF me IS NULL OR p_action IS NULL OR p_action NOT IN ('status','block','unblock','send')
    THEN RAISE EXCEPTION 'Invalid chat action'; END IF;
  SELECT CASE WHEN f.requester_id=me THEN f.recipient_id ELSE f.requester_id END
    INTO peer FROM public.friendships f
    WHERE f.id=p_friendship AND f.accepted_at IS NOT NULL
      AND me IN (f.requester_id,f.recipient_id) FOR UPDATE;
  IF NOT FOUND THEN RETURN '{"status":"unavailable"}'::jsonb; END IF;

  IF p_action='block' THEN
    INSERT INTO public.message_blocks(owner_id,blocked_id) VALUES(me,peer)
      ON CONFLICT DO NOTHING;
  ELSIF p_action='unblock' THEN
    DELETE FROM public.message_blocks WHERE owner_id=me AND blocked_id=peer;
  END IF;
  SELECT EXISTS(SELECT FROM public.message_blocks WHERE owner_id=me AND blocked_id=peer),
         EXISTS(SELECT FROM public.message_blocks WHERE owner_id=peer AND blocked_id=me)
    INTO mine,theirs;

  IF p_action='send' AND NOT (mine OR theirs) THEN
    IF p_body IS NULL OR char_length(p_body) NOT BETWEEN 1 AND 1000
       OR p_body !~ '[^[:space:]]' THEN
      RETURN '{"status":"invalid"}'::jsonb;
    END IF;
    INSERT INTO public.private_messages(friendship_id,sender_id,recipient_id,body)
      VALUES(p_friendship,me,peer,btrim(p_body)) RETURNING id INTO msg;
  END IF;
  RETURN jsonb_build_object('status',CASE WHEN mine OR theirs THEN 'blocked' ELSE 'ok' END,
    'blockedByMe',mine,'messageId',msg);
END;
$$;

CREATE FUNCTION public.report_private_message(p_message uuid,p_reason text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.message_reports(message_id,reporter_id,reported_id,reason,message_body,sent_at)
    SELECT id,recipient_id,sender_id,p_reason,body,created_at
    FROM public.private_messages WHERE id=p_message AND recipient_id=auth.uid()
    ON CONFLICT DO NOTHING;
  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.private_chat(uuid,text,text),public.report_private_message(uuid,text)
  FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.private_chat(uuid,text,text),public.report_private_message(uuid,text)
  TO authenticated;
ALTER PUBLICATION supabase_realtime ADD TABLE public.private_messages;
NOTIFY pgrst, 'reload schema';
COMMIT;

SELECT (SELECT relrowsecurity FROM pg_class WHERE oid='public.private_messages'::regclass) AS rls_enabled,
  EXISTS (SELECT FROM pg_publication_tables WHERE pubname='supabase_realtime'
    AND schemaname='public' AND tablename='private_messages') AS realtime_enabled,
  has_function_privilege('authenticated','public.private_chat(uuid,text,text)','EXECUTE') AS player_can_chat,
  has_function_privilege('anon','public.private_chat(uuid,text,text)','EXECUTE') AS guest_can_chat,
  has_table_privilege('authenticated','public.private_messages','INSERT') AS direct_insert,
  has_table_privilege('authenticated','public.message_reports','SELECT') AS player_can_read_reports;

-- S63_01_Game_Chat
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE public.game_chat_settings (
  game_id uuid NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  muted boolean NOT NULL DEFAULT false,
  last_sent_at timestamptz,
  PRIMARY KEY (game_id,player_id)
);

-- Each participant reads only their own copy. Muted opponents get no copy.
CREATE TABLE public.game_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id uuid NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mine boolean NOT NULL,
  phrase text NOT NULL CHECK (phrase IN
    ('Good luck!', 'Have fun!', 'Nice move!', 'Well played!', 'Thanks!', 'Good game!')),
  sent_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX game_messages_recent ON public.game_messages(game_id,player_id,sent_at DESC);
ALTER TABLE public.game_chat_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.game_chat_settings, public.game_messages
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.game_messages TO authenticated;
CREATE POLICY game_messages_own ON public.game_messages FOR SELECT TO authenticated
  USING (player_id = (SELECT auth.uid()));

CREATE FUNCTION public.game_chat(p_game uuid,p_action text,p_phrase text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  me uuid := auth.uid();
  peer uuid;
  silent boolean;
  paused boolean;
  can_send boolean;
  stamp timestamptz;
BEGIN
  IF me IS NULL OR p_action IS NULL OR p_action NOT IN ('status','mute','unmute','send') THEN
    RAISE EXCEPTION 'Invalid chat request';
  END IF;
  SELECT CASE WHEN white_id=me THEN black_id ELSE white_id END,
    status='active' OR (status='finished' AND updated_at > clock_timestamp()-interval '2 minutes')
    INTO peer,can_send FROM public.games
    WHERE id=p_game AND me IN (white_id,black_id) AND status IN ('active','finished');
  IF peer IS NULL THEN RETURN '{"status":"unavailable"}'::jsonb; END IF;

  IF p_action IN ('mute','unmute') THEN
    INSERT INTO public.game_chat_settings(game_id,player_id,muted)
      VALUES(p_game,me,p_action='mute')
      ON CONFLICT(game_id,player_id) DO UPDATE SET muted=excluded.muted;
  END IF;
  SELECT EXISTS(SELECT FROM public.game_chat_settings WHERE game_id=p_game AND player_id=me AND muted),
    EXISTS(SELECT FROM public.message_blocks
      WHERE (owner_id=me AND blocked_id=peer) OR (owner_id=peer AND blocked_id=me))
    INTO silent,paused;
  IF paused OR silent OR NOT can_send OR p_action <> 'send' THEN
    RETURN jsonb_build_object('status', CASE WHEN paused THEN 'blocked' WHEN silent THEN 'muted'
      WHEN NOT can_send THEN 'closed' ELSE 'ready' END, 'muted',silent);
  END IF;
  IF p_phrase IS NULL OR p_phrase NOT IN
    ('Good luck!', 'Have fun!', 'Nice move!', 'Well played!', 'Thanks!', 'Good game!') THEN
    RETURN '{"status":"invalid"}'::jsonb;
  END IF;

  -- One atomic cooldown across tabs, independent of game clocks and state_version.
  stamp := clock_timestamp();
  INSERT INTO public.game_chat_settings AS s(game_id,player_id,last_sent_at)
    VALUES(p_game,me,stamp)
    ON CONFLICT(game_id,player_id) DO UPDATE SET last_sent_at=excluded.last_sent_at
      WHERE NOT s.muted AND (s.last_sent_at IS NULL OR s.last_sent_at <= stamp-interval '5 seconds');
  IF NOT FOUND THEN RETURN '{"status":"wait"}'::jsonb; END IF;

  INSERT INTO public.game_messages(game_id,player_id,mine,phrase,sent_at)
    VALUES(p_game,me,true,p_phrase,stamp);
  INSERT INTO public.game_messages(game_id,player_id,mine,phrase,sent_at)
    SELECT p_game,peer,false,p_phrase,stamp WHERE NOT EXISTS
      (SELECT FROM public.game_chat_settings WHERE game_id=p_game AND player_id=peer AND muted);
  RETURN '{"status":"sent"}'::jsonb;
END;
$$;
REVOKE ALL ON FUNCTION public.game_chat(uuid,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.game_chat(uuid,text,text) TO authenticated;
ALTER PUBLICATION supabase_realtime ADD TABLE public.game_messages;
NOTIFY pgrst, 'reload schema';
COMMIT;

SELECT (SELECT relrowsecurity FROM pg_class WHERE oid='public.game_messages'::regclass) AS rls_enabled,
  EXISTS(SELECT FROM pg_publication_tables WHERE pubname='supabase_realtime'
    AND schemaname='public' AND tablename='game_messages') AS realtime_enabled,
  has_function_privilege('authenticated','public.game_chat(uuid,text,text)','EXECUTE') AS player_can_chat,
  has_function_privilege('anon','public.game_chat(uuid,text,text)','EXECUTE') AS guest_can_chat,
  has_table_privilege('authenticated','public.game_messages','INSERT') AS direct_insert;

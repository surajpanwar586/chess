-- Session 107. Adult confirmation is per player and game, off by default.
BEGIN;
SET LOCAL lock_timeout='5s';
ALTER TABLE public.game_chat_settings ADD COLUMN adult_chat boolean NOT NULL DEFAULT false;
ALTER TABLE public.game_messages ADD COLUMN typed boolean NOT NULL DEFAULT false;
ALTER TABLE public.game_messages DROP CONSTRAINT game_messages_phrase_check;
ALTER TABLE public.game_messages ADD CONSTRAINT game_messages_phrase_check CHECK (
  (typed AND char_length(phrase) BETWEEN 1 AND 160) OR
  (NOT typed AND phrase IN ('Good luck!', 'Have fun!', 'Nice move!', 'Well played!', 'Thanks!', 'Good game!',
    ':cheer:', ':wow:', ':think:', ':grin:', ':respect:', ':focus:'))
);

CREATE OR REPLACE FUNCTION public.game_chat(p_game uuid,p_action text,p_phrase text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  me uuid:=auth.uid(); peer uuid; can_send boolean; silent boolean; paused boolean;
  mine_block boolean; opted boolean; both_on boolean; restricted boolean;
  stamp timestamptz; body text:=btrim(p_phrase); compact text; msg uuid;
BEGIN
  IF me IS NULL OR p_action IS NULL OR p_action NOT IN
    ('status','mute','unmute','send','type','enable18','disable','block','unblock','report') THEN
    RAISE EXCEPTION 'Invalid chat request';
  END IF;
  SELECT CASE WHEN white_id=me THEN black_id ELSE white_id END,
    status='active' OR (status='finished' AND updated_at>clock_timestamp()-interval '2 minutes')
    INTO peer,can_send FROM public.games
    WHERE id=p_game AND me IN (white_id,black_id) AND status IN ('active','finished');
  IF peer IS NULL THEN RETURN '{"status":"unavailable"}'::jsonb; END IF;

  -- Only a received message in this game can enter the existing moderation queue.
  IF p_action='report' THEN
    IF p_phrase IS NULL OR p_phrase !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      THEN RETURN '{"status":"invalid"}'::jsonb; END IF;
    msg:=p_phrase::uuid;
    INSERT INTO public.message_reports(message_id,reporter_id,reported_id,reason,message_body,sent_at)
      SELECT id,me,peer,'inappropriate',phrase,sent_at FROM public.game_messages
      WHERE id=msg AND game_id=p_game AND player_id=me AND NOT mine AND typed
      ON CONFLICT DO NOTHING;
    IF NOT FOUND THEN RETURN '{"status":"invalid"}'::jsonb; END IF;
    UPDATE public.player_reports SET game_id=p_game WHERE message_id=msg;
    RETURN '{"status":"reported"}'::jsonb;
  END IF;

  -- Serialize changes across games for this pair, including simultaneous blocks and sends.
  IF p_action<>'status' THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(least(me,peer)::text||greatest(me,peer)::text,107));
  END IF;
  IF p_action='block' THEN
    INSERT INTO public.message_blocks(owner_id,blocked_id) VALUES(me,peer) ON CONFLICT DO NOTHING;
  ELSIF p_action='unblock' THEN
    DELETE FROM public.message_blocks WHERE owner_id=me AND blocked_id=peer;
  ELSIF p_action IN ('mute','unmute') THEN
    INSERT INTO public.game_chat_settings(game_id,player_id,muted) VALUES(p_game,me,p_action='mute')
      ON CONFLICT(game_id,player_id) DO UPDATE SET muted=excluded.muted;
  ELSIF p_action='disable' OR (p_action='enable18' AND can_send) THEN
    INSERT INTO public.game_chat_settings(game_id,player_id,adult_chat) VALUES(p_game,me,p_action='enable18')
      ON CONFLICT(game_id,player_id) DO UPDATE SET adult_chat=excluded.adult_chat;
  END IF;
  SELECT EXISTS(SELECT FROM public.message_blocks WHERE owner_id=me AND blocked_id=peer),
    EXISTS(SELECT FROM public.message_blocks WHERE owner_id=peer AND blocked_id=me),
    EXISTS(SELECT FROM public.play_bans WHERE user_id IN (me,peer))
    INTO mine_block,paused,restricted;
  SELECT coalesce(bool_or(muted) FILTER(WHERE player_id=me),false),
    coalesce(bool_or(adult_chat) FILTER(WHERE player_id=me),false),
    count(*) FILTER(WHERE adult_chat)=2
    INTO silent,opted,both_on FROM public.game_chat_settings
    WHERE game_id=p_game AND player_id IN (me,peer);
  IF mine_block OR paused OR restricted OR silent OR NOT can_send OR p_action NOT IN ('send','type') THEN
    RETURN jsonb_build_object('status',CASE WHEN mine_block OR paused THEN 'blocked' WHEN restricted THEN 'unavailable'
      WHEN silent THEN 'muted' WHEN NOT can_send THEN 'closed' ELSE 'ready' END,
      'muted',silent,'blockedByMe',mine_block,'opted',opted,'open',both_on);
  END IF;

  IF p_action='type' THEN
    IF NOT both_on THEN RETURN '{"status":"disabled"}'::jsonb; END IF;
    IF body IS NULL OR char_length(body) NOT BETWEEN 1 AND 160 OR body !~ '[^[:space:]]'
      OR body ~ '[[:cntrl:]]' THEN RETURN '{"status":"invalid"}'::jsonb; END IF;
    body:=btrim(normalize(body,NFKC));
    IF body='' THEN RETURN '{"status":"invalid"}'::jsonb; END IF;
    compact:=regexp_replace(translate(lower(body),'013457@$','oieastas'),'[^a-z]','','g');
    IF char_length(body)>160 OR body ~ U&'[\200B-\200F\202A-\202E\2060-\206F\FEFF]'
      OR compact ~ '(fuck|shithead|bitch|asshole|dickhead|cunt|killurself|killyourself|nigg(er|a)|faggot|chutiya|madarchod|bhenchod|behenchod)'
      OR lower(body) ~ '\m(shit|idiot|moron|retard|kys|loser|porn|sex|telegram|whatsapp)\M'
      OR lower(body) ~ '(https?[[:space:]]*:|www[.]|@|[.](com|net|org|io|gg|in|me|xyz)\M)'
      OR char_length(regexp_replace(body,'[^0-9]','','g'))>=7
      THEN RETURN '{"status":"filtered"}'::jsonb; END IF;
  ELSIF p_phrase IS NULL OR p_phrase NOT IN
    ('Good luck!', 'Have fun!', 'Nice move!', 'Well played!', 'Thanks!', 'Good game!',
    ':cheer:', ':wow:', ':think:', ':grin:', ':respect:', ':focus:') THEN
    RETURN '{"status":"invalid"}'::jsonb;
  ELSE body:=p_phrase;
  END IF;
  stamp:=clock_timestamp();
  INSERT INTO public.game_chat_settings AS s(game_id,player_id,last_sent_at)
    VALUES(p_game,me,stamp)
    ON CONFLICT(game_id,player_id) DO UPDATE SET last_sent_at=excluded.last_sent_at
      WHERE NOT s.muted AND (s.last_sent_at IS NULL OR s.last_sent_at<=stamp-interval '5 seconds');
  IF NOT FOUND THEN RETURN '{"status":"wait"}'::jsonb; END IF;
  INSERT INTO public.game_messages(game_id,player_id,mine,phrase,sent_at,typed)
    VALUES(p_game,me,true,body,stamp,p_action='type');
  INSERT INTO public.game_messages(game_id,player_id,mine,phrase,sent_at,typed)
    SELECT p_game,peer,false,body,stamp,p_action='type' WHERE NOT EXISTS
      (SELECT FROM public.game_chat_settings WHERE game_id=p_game AND player_id=peer AND muted);
  RETURN '{"status":"sent"}'::jsonb;
END $$;
REVOKE ALL ON FUNCTION public.game_chat(uuid,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.game_chat(uuid,text,text) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;

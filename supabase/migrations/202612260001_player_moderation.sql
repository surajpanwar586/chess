-- S70_02_Player_Moderation
BEGIN;
SET LOCAL lock_timeout='5s';

-- Membership is granted separately by the project owner. Lesson roles are unrelated.
CREATE TABLE public.platform_moderators (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  granted_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.player_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL,
  reported_id uuid NOT NULL,
  reason text NOT NULL CHECK(reason IN ('spam','harassment','inappropriate','cheating','other')),
  details text NOT NULL DEFAULT '' CHECK(char_length(details)<=1000),
  message_id uuid UNIQUE REFERENCES public.message_reports(message_id),
  game_id uuid,
  reported_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  resolved_at timestamptz,
  CHECK(reporter_id<>reported_id)
);
CREATE UNIQUE INDEX report_one_open ON public.player_reports(reporter_id,reported_id)
 WHERE resolved_at IS NULL AND message_id IS NULL;
CREATE INDEX report_inbox ON public.player_reports(reported_at) WHERE resolved_at IS NULL;
CREATE TABLE public.moderation_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  moderator_id uuid NOT NULL,
  player_id uuid NOT NULL,
  report_id uuid UNIQUE REFERENCES public.player_reports(id),
  action text NOT NULL CHECK(action IN ('dismiss','warn','ban','unban')),
  reason text NOT NULL CHECK(char_length(reason) BETWEEN 3 AND 500),
  acted_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX moderation_player_history ON public.moderation_actions(player_id,acted_at DESC);
CREATE TABLE public.play_bans (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  action_id uuid NOT NULL UNIQUE REFERENCES public.moderation_actions(id),
  banned_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE public.platform_moderators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moderation_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.play_bans ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_moderators,public.player_reports,public.moderation_actions,public.play_bans
 FROM PUBLIC,anon,authenticated,service_role;

-- Retain message text only in its original protected table.
CREATE FUNCTION public.queue_message_report() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  INSERT INTO public.player_reports(reporter_id,reported_id,reason,message_id,reported_at)
  VALUES(NEW.reporter_id,NEW.reported_id,NEW.reason,NEW.message_id,NEW.reported_at)
  ON CONFLICT(message_id) DO NOTHING;
  RETURN NEW;
END;
$$;
CREATE TRIGGER queue_message_report AFTER INSERT ON public.message_reports
 FOR EACH ROW EXECUTE FUNCTION public.queue_message_report();
INSERT INTO public.player_reports(reporter_id,reported_id,reason,message_id,reported_at)
 SELECT reporter_id,reported_id,reason,message_id,reported_at FROM public.message_reports
 ON CONFLICT(message_id) DO NOTHING;

CREATE FUNCTION public.report_player(p_player uuid,p_reason text,p_details text DEFAULT '',p_game uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE me uuid:=auth.uid(); rid uuid;
BEGIN
  IF me IS NULL OR me=p_player OR NOT EXISTS(SELECT FROM public.profiles WHERE id=me)
    OR NOT EXISTS(SELECT FROM public.profiles WHERE id=p_player) THEN RAISE EXCEPTION 'Invalid player'; END IF;
  IF p_game IS NOT NULL AND NOT EXISTS(SELECT FROM public.games WHERE id=p_game
    AND me IN (white_id,black_id) AND p_player IN (white_id,black_id)) THEN
    RAISE EXCEPTION 'Invalid game';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(me::text,70));
  IF (SELECT count(*) FROM public.player_reports WHERE reporter_id=me AND message_id IS NULL
      AND reported_at>now()-interval '1 hour')>=10 THEN RAISE EXCEPTION 'Report limit reached'; END IF;
  INSERT INTO public.player_reports(reporter_id,reported_id,reason,details,game_id)
    VALUES(me,p_player,p_reason,btrim(coalesce(p_details,'')),p_game) RETURNING id INTO rid;
  RETURN rid;
END;
$$;

CREATE FUNCTION public.my_moderation() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT jsonb_build_object(
    'moderator',EXISTS(SELECT FROM public.platform_moderators WHERE user_id=auth.uid()),
    'banned',EXISTS(SELECT FROM public.play_bans WHERE user_id=auth.uid()),
    'notices',coalesce((SELECT jsonb_agg(x ORDER BY x.acted_at DESC) FROM (
      SELECT action,reason,acted_at FROM public.moderation_actions
      WHERE player_id=auth.uid() AND action<>'dismiss' ORDER BY acted_at DESC LIMIT 10
    ) x),'[]'::jsonb));
$$;

CREATE FUNCTION public.moderation_dashboard(p_tab text DEFAULT 'reports',p_page integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE rows_out jsonb;
BEGIN
  IF NOT EXISTS(SELECT FROM public.platform_moderators WHERE user_id=auth.uid()) THEN
    RAISE EXCEPTION 'Moderator only' USING ERRCODE='42501';
  END IF;
  IF p_page IS NULL OR p_page NOT BETWEEN 0 AND 100000 THEN RAISE EXCEPTION 'Invalid page'; END IF;
  IF p_tab='reports' THEN
    SELECT jsonb_agg(x ORDER BY x.reported_at,x.id) INTO rows_out FROM (
      SELECT r.*,m.message_body,m.sent_at,coalesce(nullif(f.display_name,''),f.username,'Player') AS name,
        f.username,b.user_id IS NOT NULL AS banned
      FROM public.player_reports r LEFT JOIN public.message_reports m ON m.message_id=r.message_id
      LEFT JOIN public.profiles f ON f.id=r.reported_id LEFT JOIN public.play_bans b ON b.user_id=r.reported_id
      WHERE r.resolved_at IS NULL ORDER BY r.reported_at,r.id LIMIT 25 OFFSET p_page*25
    ) x;
  ELSIF p_tab IN ('history','bans') THEN
    SELECT jsonb_agg(x ORDER BY x.acted_at DESC,x.id) INTO rows_out FROM (
      SELECT a.*,coalesce(nullif(f.display_name,''),f.username,'Player') AS name,f.username
      FROM public.moderation_actions a LEFT JOIN public.profiles f ON f.id=a.player_id
      WHERE p_tab='history' OR EXISTS(SELECT FROM public.play_bans WHERE action_id=a.id)
      ORDER BY a.acted_at DESC,a.id LIMIT 25 OFFSET p_page*25
    ) x;
  ELSE RAISE EXCEPTION 'Unknown tab';
  END IF;
  RETURN coalesce(rows_out,'[]'::jsonb);
END;
$$;

-- Shared server guard for Edge Functions, matchmaking, tournaments and direct RPCs.
CREATE FUNCTION public.check_play_access() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE ids uuid[]; who uuid;
BEGIN
  IF TG_TABLE_NAME='games' THEN
    IF TG_OP='UPDATE' THEN
      IF NEW.move_number=OLD.move_number AND NEW.status NOT IN ('active','waiting') THEN RETURN NEW; END IF;
    ELSIF NEW.status NOT IN ('active','waiting') THEN RETURN NEW;
    END IF;
    ids:=ARRAY[NEW.white_id,NEW.black_id];
  ELSIF TG_TABLE_NAME='friend_challenges' THEN
    ids:=ARRAY[NEW.sender_id];
  ELSE
    ids:=ARRAY[NEW.user_id];
  END IF;
  FOR who IN SELECT DISTINCT u FROM unnest(ids) u WHERE u IS NOT NULL ORDER BY u LOOP
    PERFORM pg_advisory_xact_lock_shared(hashtextextended(who::text,7070));
    IF EXISTS(SELECT FROM public.play_bans WHERE user_id=who) THEN
      RAISE EXCEPTION 'Online play restricted' USING ERRCODE='PT403';
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;
CREATE TRIGGER games_check_play BEFORE INSERT OR UPDATE ON public.games
 FOR EACH ROW EXECUTE FUNCTION public.check_play_access();
CREATE TRIGGER queue_check_play BEFORE INSERT OR UPDATE ON public.matchmaking_queue
 FOR EACH ROW EXECUTE FUNCTION public.check_play_access();
CREATE TRIGGER challenge_check_play BEFORE INSERT ON public.friend_challenges
 FOR EACH ROW EXECUTE FUNCTION public.check_play_access();
CREATE TRIGGER arena_check_play BEFORE INSERT OR UPDATE ON public.arena_players
 FOR EACH ROW WHEN (NEW.ready_at IS NOT NULL) EXECUTE FUNCTION public.check_play_access();
CREATE TRIGGER swiss_check_play BEFORE INSERT ON public.swiss_players
 FOR EACH ROW EXECUTE FUNCTION public.check_play_access();

CREATE FUNCTION public.review_player(p_action text,p_player uuid,p_reason text,p_report uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE me uuid:=auth.uid(); aid uuid;
BEGIN
  PERFORM 1 FROM public.platform_moderators WHERE user_id=me FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Moderator only' USING ERRCODE='42501'; END IF;
  IF p_action IS NULL OR p_action NOT IN ('dismiss','warn','ban','unban') OR p_player IS NULL
    OR (p_action='unban')<>(p_report IS NULL) THEN RAISE EXCEPTION 'Invalid review'; END IF;
  IF me=p_player THEN RAISE EXCEPTION 'Cannot review yourself'; END IF;
  IF p_action IN ('warn','ban') AND (EXISTS(SELECT FROM public.platform_moderators WHERE user_id=p_player)
    OR NOT EXISTS(SELECT FROM public.profiles WHERE id=p_player)) THEN RAISE EXCEPTION 'Protected or missing account'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_player::text,7070));
  IF p_report IS NOT NULL THEN
    UPDATE public.player_reports SET resolved_at=clock_timestamp()
      WHERE id=p_report AND reported_id=p_player AND resolved_at IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Report unavailable'; END IF;
  END IF;
  INSERT INTO public.moderation_actions(moderator_id,player_id,report_id,action,reason)
    VALUES(me,p_player,p_report,p_action,btrim(regexp_replace(p_reason,'[[:space:]]+',' ','g')))
    RETURNING id INTO aid;
  IF p_action='ban' THEN
    INSERT INTO public.play_bans(user_id,action_id) VALUES(p_player,aid);
    DELETE FROM public.matchmaking_queue WHERE user_id=p_player AND matched_game_id IS NULL;
    UPDATE public.arena_players SET ready_at=NULL,last_seen=NULL WHERE user_id=p_player AND ready_at IS NOT NULL;
    DELETE FROM public.friend_challenges WHERE sender_id=p_player AND game_id IS NULL;
    DELETE FROM public.swiss_players p USING public.swiss_events e
      WHERE e.id=p.event_id AND e.round_no=0 AND p.user_id=p_player;
    -- Cancel registration only for a banned host's unstarted event.
    UPDATE public.swiss_events SET finished_at=clock_timestamp()
      WHERE host_id=p_player AND round_no=0 AND finished_at IS NULL;
    UPDATE public.games SET status='aborted',end_reason='moderation',result=NULL,draw_offered_by=NULL
      WHERE p_player IN (white_id,black_id) AND status IN ('waiting','active')
        AND (move_deadline IS NULL OR move_deadline>clock_timestamp()+interval '2 seconds');
  ELSIF p_action='unban' THEN
    DELETE FROM public.play_bans WHERE user_id=p_player;
    IF NOT FOUND THEN RAISE EXCEPTION 'Player is not banned'; END IF;
  END IF;
  RETURN aid;
END;
$$;

REVOKE ALL ON FUNCTION public.queue_message_report(),public.check_play_access(),
 public.report_player(uuid,text,text,uuid),public.my_moderation(),public.moderation_dashboard(text,integer),
 public.review_player(text,uuid,text,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.report_player(uuid,text,text,uuid),public.my_moderation(),
 public.moderation_dashboard(text,integer),public.review_player(text,uuid,text,uuid) TO authenticated;

-- Do not overwrite a locally modified Session 67 pairing function.
DO $check$
BEGIN
  IF (SELECT md5(replace(prosrc,chr(13),'')) FROM pg_proc
      WHERE oid='public.swiss_step(text,uuid,text,integer,integer)'::regprocedure)
      IS DISTINCT FROM 'e41cc7190fa5ecc9787d041f4321d5b6' THEN
    RAISE EXCEPTION 'Swiss function differs from Session 67. Review before applying moderation.';
  END IF;
END;
$check$;

CREATE OR REPLACE FUNCTION public.swiss_step(p_action text,p_event uuid DEFAULT NULL,p_title text DEFAULT NULL,
  p_rounds integer DEFAULT 3,p_seconds integer DEFAULT 60) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  me uuid:=auth.uid();
  ev public.swiss_events%ROWTYPE;
  pool uuid[]; pairs uuid[]; bye uuid; w uuid; b uuid; tmp uuid; gid uuid;
  i integer; advance boolean:=false; member boolean; ranks jsonb; boards jsonb;
BEGIN
  IF me IS NULL OR NOT EXISTS(SELECT FROM public.profiles WHERE id=me) THEN RAISE EXCEPTION 'Sign in first'; END IF;
  IF p_action IS NULL OR p_action NOT IN ('create','join','leave','cancel','start','tick','view') THEN
    RAISE EXCEPTION 'Unknown action';
  END IF;
  IF p_action='create' THEN
    INSERT INTO public.swiss_events(host_id,title,rounds,seconds_per_player)
      VALUES(me,btrim(regexp_replace(p_title,'[[:space:]]+',' ','g')),p_rounds,p_seconds) RETURNING * INTO ev;
    INSERT INTO public.swiss_players VALUES(ev.id,me,DEFAULT);
  ELSE
    SELECT * INTO ev FROM public.swiss_events WHERE id=p_event FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Tournament unavailable'; END IF;
  END IF;
  IF p_action IN ('join','leave','cancel','start') AND (ev.round_no<>0 OR ev.finished_at IS NOT NULL) THEN
    RAISE EXCEPTION 'Registration closed';
  END IF;
  IF p_action IN ('start','cancel') AND ev.host_id IS DISTINCT FROM me THEN RAISE EXCEPTION 'Host only'; END IF;
  IF p_action='cancel' THEN
    DELETE FROM public.swiss_events WHERE id=ev.id;
    RETURN jsonb_build_object('cancelled',true);
  ELSIF p_action='join' THEN
    INSERT INTO public.swiss_players VALUES(ev.id,me,DEFAULT) ON CONFLICT DO NOTHING;
    IF (SELECT count(*) FROM public.swiss_players WHERE event_id=ev.id)>32 THEN RAISE EXCEPTION 'Tournament full'; END IF;
  ELSIF p_action='leave' THEN
    IF ev.host_id=me THEN RAISE EXCEPTION 'Host must cancel'; END IF;
    DELETE FROM public.swiss_players WHERE event_id=ev.id AND user_id=me;
  END IF;
  member:=EXISTS(SELECT FROM public.swiss_players WHERE event_id=ev.id AND user_id=me);
  IF p_action='start' THEN
    DELETE FROM public.swiss_players p WHERE p.event_id=ev.id AND NOT EXISTS(SELECT FROM public.profiles f WHERE f.id=p.user_id);
    IF (SELECT count(*) FROM public.swiss_players WHERE event_id=ev.id)<ev.rounds+1 THEN
      RAISE EXCEPTION 'Need at least % players',ev.rounds+1;
    END IF;
    advance:=true;
  ELSIF p_action='tick' AND member AND ev.round_no>0 AND ev.finished_at IS NULL
    AND NOT EXISTS(SELECT FROM public.swiss_boards s JOIN public.games g ON g.id=s.game_id
      WHERE s.event_id=ev.id AND s.round_no=ev.round_no AND g.status NOT IN ('finished','aborted')) THEN
    IF ev.round_no=ev.rounds THEN
      UPDATE public.swiss_events SET finished_at=clock_timestamp() WHERE id=ev.id RETURNING * INTO ev;
    ELSE advance:=true;
    END IF;
  END IF;

  IF advance THEN
    SELECT array_agg(player ORDER BY points DESC,buchholz DESC,wins DESC,player)
      INTO pool FROM public.swiss_scores(ev.id);
    IF cardinality(pool)%2=1 THEN
      FOR i IN REVERSE cardinality(pool)..1 LOOP
        IF EXISTS(SELECT FROM public.swiss_boards WHERE event_id=ev.id AND game_id IS NULL
          AND white_id=pool[i]) THEN CONTINUE; END IF;
        pairs:=public.swiss_match(ev.id,array_remove(pool,pool[i]));
        IF pairs IS NOT NULL THEN bye:=pool[i]; EXIT; END IF;
      END LOOP;
    ELSE pairs:=public.swiss_match(ev.id,pool);
    END IF;
    IF pairs IS NULL THEN RAISE EXCEPTION 'No valid pairings'; END IF;
    UPDATE public.swiss_events SET round_no=round_no+1 WHERE id=ev.id RETURNING * INTO ev;
    FOR i IN 1..cardinality(pairs) BY 2 LOOP
      w:=pairs[i]; b:=pairs[i+1];
      IF (SELECT sum(CASE WHEN player=w THEN balance ELSE -balance END)
          FROM public.swiss_scores(ev.id) WHERE player IN (w,b))>0 THEN
        tmp:=w; w:=b; b:=tmp;
      END IF;
      -- A banned participant cannot take a seat or stall a later Swiss round.
      BEGIN
        INSERT INTO public.games(white_id,black_id,status,initial_time_seconds,increment_seconds,rated,clock_enabled)
          VALUES(w,b,'active',ev.seconds_per_player,0,false,true) RETURNING id INTO gid;
      EXCEPTION WHEN SQLSTATE 'PT403' THEN
        IF NOT EXISTS(SELECT FROM public.play_bans WHERE user_id IN (w,b)) THEN RAISE; END IF;
        INSERT INTO public.games(white_id,black_id,status,end_reason,initial_time_seconds,increment_seconds,rated,clock_enabled)
          VALUES(w,b,'aborted','moderation',ev.seconds_per_player,0,false,true) RETURNING id INTO gid;
      END;
      INSERT INTO public.swiss_boards VALUES(ev.id,ev.round_no,(i+1)/2,w,b,gid);
    END LOOP;
    IF bye IS NOT NULL THEN
      INSERT INTO public.swiss_boards VALUES(ev.id,ev.round_no,cardinality(pairs)/2+1,bye,NULL,NULL);
    END IF;
  END IF;

  SELECT jsonb_agg(r ORDER BY r.place,r.player) INTO ranks FROM (
    SELECT player,name,points,buchholz,wins,rank() OVER(ORDER BY points DESC,buchholz DESC,wins DESC) AS place
    FROM public.swiss_scores(ev.id)) r;
  SELECT coalesce(jsonb_agg(jsonb_build_object('round',s.round_no,'board',s.board_no,
    'white',s.white_id,'black',s.black_id,'status',coalesce(g.status,'bye'),'result',g.result)
    ORDER BY s.round_no,s.board_no),'[]'::jsonb) INTO boards
    FROM public.swiss_boards s LEFT JOIN public.games g ON g.id=s.game_id WHERE s.event_id=ev.id;
  SELECT s.game_id INTO gid FROM public.swiss_boards s JOIN public.games g ON g.id=s.game_id
    WHERE s.event_id=ev.id AND me IN (s.white_id,s.black_id) AND g.status='active';
  RETURN jsonb_build_object('id',ev.id,'title',ev.title,'rounds',ev.rounds,'round_no',ev.round_no,
    'seconds_per_player',ev.seconds_per_player,'host',ev.host_id=me,'joined',member,
    'finished',ev.finished_at IS NOT NULL,'game_id',gid,'standings',ranks,'boards',boards);
END;
$$;
NOTIFY pgrst,'reload schema';
COMMIT;

SELECT
 (SELECT count(*) FROM public.platform_moderators) AS moderators,
 (SELECT count(*) FROM public.play_bans) AS bans,
 (SELECT count(*) FROM pg_class WHERE oid IN ('public.platform_moderators'::regclass,
   'public.player_reports'::regclass,'public.moderation_actions'::regclass,'public.play_bans'::regclass)
   AND relrowsecurity) AS rls_tables,
 (SELECT count(*) FROM pg_trigger WHERE tgfoid='public.check_play_access()'::regprocedure AND tgenabled='O') AS guards,
 has_function_privilege('authenticated','public.report_player(uuid,text,text,uuid)','EXECUTE') AS player_report,
 has_function_privilege('anon','public.review_player(text,uuid,text,uuid)','EXECUTE') AS guest_review,
 has_table_privilege('authenticated','public.player_reports','SELECT') AS direct_read,
 has_table_privilege('authenticated','public.play_bans','INSERT') AS direct_ban;

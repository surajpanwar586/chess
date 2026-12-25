-- S67_02_Swiss
BEGIN;
SET LOCAL lock_timeout='5s';

CREATE TABLE public.swiss_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  host_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 60),
  rounds integer NOT NULL CHECK (rounds IN (1,3)),
  seconds_per_player integer NOT NULL CHECK (seconds_per_player IN (60,180,300)),
  round_no integer NOT NULL DEFAULT 0 CHECK (round_no BETWEEN 0 AND rounds),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  finished_at timestamptz
);
CREATE UNIQUE INDEX swiss_host_open ON public.swiss_events(host_id) WHERE finished_at IS NULL;
CREATE TABLE public.swiss_players (
  event_id uuid REFERENCES public.swiss_events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL, -- Keep the pairing record if an account is deleted.
  joined_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(event_id,user_id)
);
CREATE INDEX swiss_user ON public.swiss_players(user_id);
CREATE TABLE public.swiss_boards (
  event_id uuid NOT NULL REFERENCES public.swiss_events(id) ON DELETE CASCADE,
  round_no integer NOT NULL CHECK (round_no BETWEEN 1 AND 3),
  board_no integer NOT NULL,
  white_id uuid NOT NULL,
  black_id uuid,
  game_id uuid UNIQUE REFERENCES public.games(id) ON DELETE RESTRICT,
  PRIMARY KEY(event_id,round_no,board_no),
  CHECK ((black_id IS NULL)=(game_id IS NULL) AND white_id IS DISTINCT FROM black_id)
);
CREATE UNIQUE INDEX swiss_no_repeats ON public.swiss_boards
  (event_id,least(white_id,black_id),greatest(white_id,black_id));
ALTER TABLE public.swiss_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.swiss_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.swiss_boards ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.swiss_events,public.swiss_players,public.swiss_boards FROM PUBLIC,anon,authenticated;

-- Standings come from the server's games. A bye earns one point and no opponent tie-break.
CREATE FUNCTION public.swiss_scores(e uuid)
RETURNS TABLE(player uuid,name text,points numeric,buchholz numeric,wins bigint,balance bigint)
LANGUAGE sql STABLE SET search_path='' AS $$
  WITH sides AS (
    SELECT s.uid,s.rival,
      CASE WHEN b.game_id IS NULL THEN 1 WHEN g.status<>'finished' THEN 0
           WHEN g.result=s.win THEN 1 WHEN g.result='1/2-1/2' THEN 0.5 ELSE 0 END AS pts,
      CASE WHEN b.game_id IS NULL THEN 0 ELSE s.colour END AS colour,
      g.status='finished' AND g.result=s.win AS won
    FROM public.swiss_boards b LEFT JOIN public.games g ON g.id=b.game_id
    CROSS JOIN LATERAL (VALUES(b.white_id,b.black_id,'1-0',1),(b.black_id,b.white_id,'0-1',-1))
      s(uid,rival,win,colour)
    WHERE b.event_id=e AND s.uid IS NOT NULL
  ), totals AS (
    SELECT p.user_id,coalesce(sum(s.pts),0) AS pts,count(*) FILTER(WHERE s.won) AS victories,
      coalesce(sum(s.colour),0) AS colours
    FROM public.swiss_players p LEFT JOIN sides s ON s.uid=p.user_id
    WHERE p.event_id=e GROUP BY p.user_id
  )
  SELECT t.user_id,coalesce(nullif(btrim(f.display_name),''),f.username,'Player'),t.pts,
    coalesce((SELECT sum(o.pts) FROM sides s JOIN totals o ON o.user_id=s.rival WHERE s.uid=t.user_id),0),
    t.victories,t.colours
  FROM totals t LEFT JOIN public.profiles f ON f.id=t.user_id;
$$;

-- Try nearest-ranked eligible opponents first. Backtrack if a pair strands someone.
CREATE FUNCTION public.swiss_match(e uuid, pool uuid[]) RETURNS uuid[]
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE other uuid; tail uuid[];
BEGIN
  IF cardinality(pool)=0 THEN RETURN ARRAY[]::uuid[]; END IF;
  FOREACH other IN ARRAY pool LOOP
    IF other=pool[1] OR EXISTS(SELECT FROM public.swiss_boards b WHERE b.event_id=e
      AND (b.white_id,b.black_id) IN ((pool[1],other),(other,pool[1]))) THEN CONTINUE; END IF;
    tail:=public.swiss_match(e,array_remove(pool[2:],other));
    IF tail IS NOT NULL THEN RETURN ARRAY[pool[1],other]||tail; END IF;
  END LOOP;
  RETURN NULL;
END;
$$;

CREATE FUNCTION public.swiss_list()
RETURNS TABLE(id uuid,title text,rounds integer,round_no integer,seconds_per_player integer,
  players bigint,joined boolean,finished boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT e.id,e.title,e.rounds,e.round_no,e.seconds_per_player,
    (SELECT count(*) FROM public.swiss_players p WHERE p.event_id=e.id),
    EXISTS(SELECT FROM public.swiss_players p WHERE p.event_id=e.id AND p.user_id=auth.uid()),
    e.finished_at IS NOT NULL
  FROM public.swiss_events e WHERE auth.uid() IS NOT NULL
  ORDER BY 8,7 DESC,e.created_at DESC LIMIT 50;
$$;

CREATE FUNCTION public.swiss_step(p_action text,p_event uuid DEFAULT NULL,p_title text DEFAULT NULL,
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
  IF p_action IN ('join','leave','cancel','start') AND ev.round_no<>0 THEN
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
      INSERT INTO public.games(white_id,black_id,status,initial_time_seconds,increment_seconds,rated,clock_enabled)
        VALUES(w,b,'active',ev.seconds_per_player,0,false,true) RETURNING id INTO gid;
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
REVOKE ALL ON FUNCTION public.swiss_scores(uuid),public.swiss_match(uuid,uuid[]),
 public.swiss_list(),public.swiss_step(text,uuid,text,integer,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.swiss_list(),public.swiss_step(text,uuid,text,integer,integer) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;

SELECT (SELECT count(*) FROM public.swiss_events) AS events,
 (SELECT count(*) FROM pg_class WHERE oid IN ('public.swiss_events'::regclass,
 'public.swiss_players'::regclass,'public.swiss_boards'::regclass) AND relrowsecurity) AS rls_tables,
 has_function_privilege('authenticated','public.swiss_step(text,uuid,text,integer,integer)','EXECUTE') AS player_can_act,
 has_function_privilege('anon','public.swiss_step(text,uuid,text,integer,integer)','EXECUTE') AS guest_can_act,
 has_table_privilege('authenticated','public.swiss_boards','INSERT') AS direct_insert;

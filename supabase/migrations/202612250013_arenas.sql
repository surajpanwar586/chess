-- S66_02_Arenas
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE public.arenas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  host_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 60),
  seconds_per_player integer NOT NULL CHECK (seconds_per_player IN (60,180,300)),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL CHECK (ends_at > starts_at)
);
CREATE INDEX arenas_end_idx ON public.arenas(ends_at DESC);
CREATE INDEX arenas_host_idx ON public.arenas(host_id);
CREATE TABLE public.arena_players (
  arena_id uuid REFERENCES public.arenas(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  joined_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  ready_at timestamptz,
  last_seen timestamptz,
  PRIMARY KEY(arena_id,user_id)
);
CREATE INDEX arena_user_idx ON public.arena_players(user_id);
CREATE TABLE public.arena_games (
  game_id uuid PRIMARY KEY REFERENCES public.games(id) ON DELETE RESTRICT,
  arena_id uuid NOT NULL REFERENCES public.arenas(id) ON DELETE CASCADE,
  white_id uuid NOT NULL,
  black_id uuid NOT NULL CHECK (white_id<>black_id),
  paired_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  closed_at timestamptz,
  score text CHECK (score IN ('1-0','0-1','1/2-1/2'))
);
CREATE INDEX arena_pair_idx ON public.arena_games(arena_id,paired_at DESC);
CREATE INDEX arena_white_idx ON public.arena_games(white_id) WHERE closed_at IS NULL;
CREATE INDEX arena_black_idx ON public.arena_games(black_id) WHERE closed_at IS NULL;
ALTER TABLE public.arenas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.arena_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.arena_games ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.arenas,public.arena_players,public.arena_games FROM PUBLIC,anon,authenticated;

-- Record the first terminal transition only. Later rematch edits cannot change points.
CREATE FUNCTION public.arena_record_result() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE stamp timestamptz := clock_timestamp();
BEGIN
  UPDATE public.arena_games ag SET closed_at=stamp,
    score=CASE WHEN NEW.status='finished' AND stamp<a.ends_at THEN NEW.result END
    FROM public.arenas a WHERE ag.arena_id=a.id AND ag.game_id=NEW.id AND ag.closed_at IS NULL;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.arena_record_result() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER arena_record_result AFTER UPDATE OF status ON public.games
  FOR EACH ROW WHEN (OLD.status='active' AND NEW.status IN ('finished','aborted'))
  EXECUTE FUNCTION public.arena_record_result();

CREATE FUNCTION public.arena_list()
RETURNS TABLE(id uuid,title text,seconds_per_player integer,starts_at timestamptz,
  ends_at timestamptz,players bigint,joined boolean,server_time timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT a.id,a.title,a.seconds_per_player,a.starts_at,a.ends_at,
   (SELECT count(*) FROM public.arena_players p WHERE p.arena_id=a.id),
   EXISTS(SELECT FROM public.arena_players p WHERE p.arena_id=a.id AND p.user_id=auth.uid()),now()
 FROM public.arenas a WHERE auth.uid() IS NOT NULL
 ORDER BY (a.ends_at>now()) DESC,7 DESC,a.starts_at DESC,a.id LIMIT 50;
$$;

-- Called by the open lobby. Only the caller can declare their own readiness.
CREATE FUNCTION public.arena_step(p_action text,p_arena uuid DEFAULT NULL,
  p_title text DEFAULT NULL,p_minutes integer DEFAULT 10,p_seconds integer DEFAULT 60)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  me uuid := auth.uid();
  a public.arenas%ROWTYPE;
  stamp timestamptz;
  opponent uuid;
  gid uuid;
  w uuid;
  b uuid;
  member boolean;
  ready boolean;
  board jsonb;
BEGIN
  IF me IS NULL OR NOT EXISTS(SELECT FROM public.profiles WHERE id=me) THEN
    RAISE EXCEPTION 'Sign in first';
  END IF;
  IF p_action IS NULL OR p_action NOT IN ('create','join','pause','tick','view') THEN
    RAISE EXCEPTION 'Unknown action';
  END IF;
  IF p_action='create' THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(me::text,66));
    IF EXISTS(SELECT FROM public.arenas WHERE host_id=me AND ends_at>clock_timestamp()) THEN
      RAISE EXCEPTION 'You already host an arena';
    END IF;
    IF p_minutes IS NULL OR p_minutes NOT IN (5,10,15,30,60) THEN RAISE EXCEPTION 'Invalid duration'; END IF;
    stamp:=clock_timestamp()+interval '1 minute';
    INSERT INTO public.arenas(host_id,title,seconds_per_player,starts_at,ends_at)
      VALUES(me,btrim(regexp_replace(p_title,'[[:space:]]+',' ','g')),p_seconds,stamp,
        stamp+make_interval(mins=>p_minutes)) RETURNING * INTO a;
  ELSE
    SELECT * INTO a FROM public.arenas WHERE id=p_arena FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Arena unavailable'; END IF;
  END IF;
  stamp:=clock_timestamp();
  IF p_action IN ('create','join') THEN
    IF stamp>=a.ends_at THEN RAISE EXCEPTION 'Arena finished'; END IF;
    INSERT INTO public.arena_players(arena_id,user_id,ready_at,last_seen)
      VALUES(a.id,me,stamp,stamp) ON CONFLICT(arena_id,user_id) DO UPDATE
      SET ready_at=coalesce(public.arena_players.ready_at,stamp),last_seen=stamp;
  ELSIF p_action='pause' THEN
    UPDATE public.arena_players SET ready_at=NULL WHERE arena_id=a.id AND user_id=me;
  ELSIF p_action='tick' AND stamp<a.ends_at THEN
    UPDATE public.arena_players SET last_seen=stamp
      WHERE arena_id=a.id AND user_id=me AND ready_at IS NOT NULL
      AND NOT EXISTS(SELECT FROM public.arena_games WHERE closed_at IS NULL AND me IN (white_id,black_id));
  END IF;
  SELECT p.ready_at IS NOT NULL INTO ready FROM public.arena_players p
    WHERE p.arena_id=a.id AND p.user_id=me;
  member:=FOUND;

  IF ready AND p_action IN ('tick','join') AND stamp>=a.starts_at AND stamp<a.ends_at THEN
    SELECT p.user_id INTO opponent FROM public.arena_players p
      WHERE p.arena_id=a.id AND p.user_id<>me AND p.ready_at IS NOT NULL
        AND p.last_seen>stamp-interval '15 seconds'
        AND NOT EXISTS(SELECT FROM public.arena_games g WHERE g.closed_at IS NULL
          AND (g.white_id IN (me,p.user_id) OR g.black_id IN (me,p.user_id)))
      ORDER BY (SELECT max(g.paired_at) FROM public.arena_games g WHERE g.arena_id=a.id
        AND (g.white_id,g.black_id) IN ((me,p.user_id),(p.user_id,me))) ASC NULLS FIRST,
        p.ready_at,p.user_id LIMIT 1;
    IF opponent IS NOT NULL THEN
      -- Lock both players in a consistent order even across different arena tabs.
      PERFORM pg_advisory_xact_lock(hashtextextended(least(me,opponent)::text,67));
      PERFORM pg_advisory_xact_lock(hashtextextended(greatest(me,opponent)::text,67));
      IF clock_timestamp()<a.ends_at AND NOT EXISTS(SELECT FROM public.arena_games g
        WHERE g.closed_at IS NULL AND (g.white_id IN (me,opponent) OR g.black_id IN (me,opponent))) THEN
        SELECT g.black_id INTO w FROM public.arena_games g WHERE g.arena_id=a.id
          AND (g.white_id,g.black_id) IN ((me,opponent),(opponent,me))
          ORDER BY g.paired_at DESC LIMIT 1;
        IF w IS NULL THEN w:=CASE WHEN random()<0.5 THEN me ELSE opponent END; END IF;
        b:=CASE WHEN w=me THEN opponent ELSE me END;
        INSERT INTO public.games(white_id,black_id,status,initial_time_seconds,increment_seconds,rated,clock_enabled)
          VALUES(w,b,'active',a.seconds_per_player,0,false,true) RETURNING id INTO gid;
        INSERT INTO public.arena_games(game_id,arena_id,white_id,black_id) VALUES(gid,a.id,w,b);
        UPDATE public.arena_players SET last_seen=NULL,ready_at=clock_timestamp()
          WHERE arena_id=a.id AND user_id IN (me,opponent);
      END IF;
    END IF;
  END IF;

  SELECT game_id INTO gid FROM public.arena_games WHERE arena_id=a.id
    AND closed_at IS NULL AND me IN (white_id,black_id);
  WITH results AS (
    SELECT side.uid,CASE WHEN g.score=side.win THEN 2 WHEN g.score='1/2-1/2' THEN 1 ELSE 0 END AS points,
      g.score IS NOT NULL AS counted,g.closed_at IS NULL AS playing
    FROM public.arena_games g CROSS JOIN LATERAL
      (VALUES(g.white_id,'1-0'),(g.black_id,'0-1')) side(uid,win) WHERE g.arena_id=a.id
  ), totals AS (
    SELECT p.user_id,coalesce(nullif(btrim(f.display_name),''),f.username,'Player') AS name,
      coalesce(sum(r.points),0) AS points,count(*) FILTER(WHERE r.counted) AS played,
      coalesce(bool_or(r.playing),false) AS playing
    FROM public.arena_players p JOIN public.profiles f ON f.id=p.user_id
    LEFT JOIN results r ON r.uid=p.user_id WHERE p.arena_id=a.id GROUP BY p.user_id,f.display_name,f.username
  )
  SELECT coalesce(jsonb_agg(t ORDER BY t.points DESC,t.name,t.user_id),'[]'::jsonb) INTO board FROM totals t;
  RETURN jsonb_build_object('id',a.id,'title',a.title,'starts_at',a.starts_at,'ends_at',a.ends_at,
    'server_time',clock_timestamp(),'seconds_per_player',a.seconds_per_player,'joined',member,
    'ready',coalesce(ready,false),'game_id',gid,'standings',board);
END;
$$;
REVOKE ALL ON FUNCTION public.arena_list(),public.arena_step(text,uuid,text,integer,integer)
  FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.arena_list(),public.arena_step(text,uuid,text,integer,integer)
  TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;

SELECT (SELECT count(*) FROM public.arenas) AS arenas,
 (SELECT count(*) FROM pg_class WHERE oid IN ('public.arenas'::regclass,
   'public.arena_players'::regclass,'public.arena_games'::regclass) AND relrowsecurity) AS rls_tables,
 EXISTS(SELECT FROM pg_trigger WHERE tgrelid='public.games'::regclass AND tgname='arena_record_result'
   AND tgenabled='O') AS scoring_enabled,
 has_function_privilege('authenticated','public.arena_step(text,uuid,text,integer,integer)','EXECUTE') AS player_can_act,
 has_function_privilege('anon','public.arena_step(text,uuid,text,integer,integer)','EXECUTE') AS guest_can_act,
 has_table_privilege('authenticated','public.arena_games','INSERT') AS direct_insert;

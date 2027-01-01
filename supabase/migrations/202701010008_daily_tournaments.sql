-- Session 104
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE public.daily_cups (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  stage int NOT NULL DEFAULT 0 CHECK(stage BETWEEN 0 AND 3)
);
CREATE UNIQUE INDEX daily_open_cup ON public.daily_cups(stage) WHERE stage=0;
CREATE TABLE public.daily_entries (
  cup bigint REFERENCES public.daily_cups,
  player uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  seed bigint GENERATED ALWAYS AS IDENTITY,
  PRIMARY KEY(cup,player)
);
CREATE INDEX daily_player_cups ON public.daily_entries(player,cup DESC);
CREATE TABLE public.daily_boards (
  game uuid PRIMARY KEY REFERENCES public.games(id) ON DELETE CASCADE,
  cup bigint REFERENCES public.daily_cups,
  round_no int NOT NULL,
  pool int NOT NULL
);
CREATE INDEX daily_round ON public.daily_boards(cup,round_no);
ALTER TABLE public.daily_cups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_boards ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.daily_cups,public.daily_entries,public.daily_boards FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.daily_ranks(e bigint,r int)
RETURNS TABLE(pool int,player uuid,points numeric,wins bigint,played bigint,place bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  WITH scores AS (
    SELECT b.pool,s.player,d.seed,
      sum(CASE WHEN g.status<>'finished' THEN 0 WHEN g.result=s.win THEN 1
        WHEN g.result='1/2-1/2' THEN 0.5 ELSE 0 END) points,
      count(*) FILTER(WHERE g.status='finished' AND g.result=s.win) wins,
      count(*) FILTER(WHERE g.status IN ('finished','aborted')) played
    FROM public.daily_boards b JOIN public.games g ON b.game=g.id
    CROSS JOIN LATERAL (VALUES(g.white_id,'1-0'),(g.black_id,'0-1')) s(player,win)
    JOIN public.daily_entries d ON d.cup=b.cup AND d.player=s.player
    WHERE b.cup=e AND b.round_no=r GROUP BY b.pool,s.player,d.seed
  )
  SELECT pool,player,points,wins,played,
    row_number() OVER(PARTITION BY pool ORDER BY points DESC,wins DESC,seed)
  FROM scores;
$$;

CREATE FUNCTION public.daily_advance(e bigint) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r int; players uuid[]; gid uuid; i int; j int; w uuid; b uuid;
BEGIN
  SELECT stage INTO r FROM public.daily_cups WHERE id=e FOR UPDATE;
  IF r IS NULL OR r=3 THEN RETURN; END IF;
  IF r=0 THEN
    DELETE FROM public.daily_entries d WHERE d.cup=e AND EXISTS
      (SELECT FROM public.play_bans WHERE user_id=d.player);
    SELECT array_agg(player ORDER BY seed) INTO players FROM public.daily_entries WHERE cup=e;
    IF cardinality(players) IS DISTINCT FROM 8 THEN RETURN; END IF;
  ELSE
    IF EXISTS(SELECT FROM public.daily_boards f JOIN public.games g ON g.id=f.game
      WHERE f.cup=e AND f.round_no=r AND g.status NOT IN ('finished','aborted')) THEN RETURN; END IF;
    IF r=1 THEN
      SELECT array_agg(player ORDER BY place,pool) INTO players FROM (
        SELECT *,row_number() OVER(PARTITION BY pool ORDER BY place) eligible
        FROM public.daily_ranks(e,1) t WHERE NOT EXISTS
          (SELECT FROM public.play_bans WHERE user_id=t.player)
      ) ranked WHERE eligible<=2;
    END IF;
  END IF;
  IF coalesce(cardinality(players),0)<2 THEN
    UPDATE public.daily_cups SET stage=3 WHERE id=e;
    RETURN;
  END IF;
  -- Alternate colors around each group, with one game per pair.
  FOR i IN 1..cardinality(players) LOOP
    FOR j IN (i+1)..cardinality(players) LOOP
      IF (i-1)/4<>(j-1)/4 THEN CONTINUE; END IF;
      IF (j-i)%2=1 THEN w:=players[i]; b:=players[j];
      ELSE w:=players[j]; b:=players[i]; END IF;
      INSERT INTO public.games(white_id,black_id,status,daily_days,initial_time_seconds,increment_seconds,clock_enabled,rated)
        VALUES(w,b,'active',1,86400,0,false,false) RETURNING id INTO gid;
      INSERT INTO public.daily_boards VALUES(gid,e,r+1,1+(i-1)/4);
    END LOOP;
  END LOOP;
  UPDATE public.daily_cups SET stage=r+1 WHERE id=e;
END $$;

CREATE FUNCTION public.daily_tournament(p_action text DEFAULT 'view') RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE me uuid:=auth.uid(); e bigint; r int; joined boolean;
BEGIN
  IF me IS NULL OR NOT EXISTS(SELECT FROM public.profiles WHERE id=me)
    OR coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'is_anonymous','false')='true'
    THEN RAISE EXCEPTION 'Sign in first'; END IF;
  IF p_action IS NULL OR p_action NOT IN ('view','join','leave') THEN RAISE EXCEPTION 'Unknown action'; END IF;
  IF p_action<>'view' THEN PERFORM pg_advisory_xact_lock(104,1); END IF;
  SELECT c.id,c.stage INTO e,r FROM public.daily_cups c JOIN public.daily_entries d ON d.cup=c.id
    WHERE d.player=me AND c.stage<3 FOR UPDATE OF c;
  IF p_action='leave' AND r=0 THEN
    DELETE FROM public.daily_entries WHERE cup=e AND player=me;
    e:=NULL;
  ELSIF p_action='join' AND e IS NULL THEN
    IF EXISTS(SELECT FROM public.play_bans WHERE user_id=me) THEN RAISE EXCEPTION 'Online play restricted'; END IF;
    SELECT id INTO e FROM public.daily_cups WHERE stage=0 FOR UPDATE;
    IF e IS NULL THEN INSERT INTO public.daily_cups(stage) VALUES(0) RETURNING id INTO e; END IF;
    INSERT INTO public.daily_entries(cup,player) VALUES(e,me);
  END IF;
  IF e IS NOT NULL THEN PERFORM public.daily_advance(e);
  ELSE SELECT max(cup) INTO e FROM public.daily_entries WHERE player=me; END IF;
  SELECT stage INTO r FROM public.daily_cups WHERE id=e;
  joined:=coalesce(r<3,false);
  RETURN jsonb_build_object('id',e,'stage',r,'joined',joined,
    'waiting',(SELECT count(*) FROM public.daily_entries d JOIN public.daily_cups c ON c.id=d.cup WHERE c.stage=0),
    'ranks',(SELECT jsonb_agg(jsonb_build_object('round',n,'pool',t.pool,'name',coalesce(p.username,'Player'),
      'mine',t.player=me,'points',t.points,'played',t.played,'place',t.place) ORDER BY n DESC,t.pool,t.place)
      FROM generate_series(1,least(coalesce(r,0),2)) n CROSS JOIN LATERAL public.daily_ranks(e,n) t
      JOIN public.profiles p ON p.id=t.player),
    'games',(SELECT jsonb_agg(jsonb_build_object('id',g.id,'name',coalesce(p.username,'Player'),
      'turn',(g.move_number%2=0)=(g.white_id=me)) ORDER BY g.move_deadline)
      FROM public.daily_boards f JOIN public.games g ON g.id=f.game
      JOIN public.profiles p ON p.id=CASE WHEN g.white_id=me THEN g.black_id ELSE g.white_id END
      WHERE f.cup=e AND g.status='active' AND me IN(g.white_id,g.black_id)));
END $$;
REVOKE ALL ON FUNCTION public.daily_ranks(bigint,int),public.daily_advance(bigint),public.daily_tournament(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.daily_tournament(text) TO authenticated;
-- Start finals even when all players have closed their browsers.
SELECT cron.schedule('daily-tournament-rounds','* * * * *',$job$
  SELECT public.daily_advance(c.id) FROM public.daily_cups c WHERE stage IN (1,2)
    AND NOT EXISTS(SELECT FROM public.daily_boards b JOIN public.games g ON g.id=b.game
      WHERE b.cup=c.id AND b.round_no=c.stage AND g.status NOT IN ('finished','aborted'));
$job$);
NOTIFY pgrst,'reload schema';
COMMIT;

-- Session 94. Only the league scheduler writes snapshots. Rated games stay unchanged.
BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE SCHEMA chess_leagues;
REVOKE ALL ON SCHEMA chess_leagues FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA chess_leagues TO anon, authenticated;

CREATE TABLE chess_leagues.season (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  starts date NOT NULL
);
INSERT INTO chess_leagues.season(starts) VALUES (date_trunc('week',now() AT TIME ZONE 'UTC')::date);

CREATE TABLE chess_leagues.results (
  starts date NOT NULL,
  player uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tier integer NOT NULL CHECK (tier BETWEEN 1 AND 3),
  points bigint NOT NULL,
  games bigint NOT NULL,
  place bigint NOT NULL,
  next_tier integer NOT NULL CHECK (next_tier BETWEEN 1 AND 3),
  PRIMARY KEY(starts,player)
);
CREATE INDEX league_last_result ON chess_leagues.results(player,starts DESC);
ALTER TABLE chess_leagues.season ENABLE ROW LEVEL SECURITY;
ALTER TABLE chess_leagues.results ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA chess_leagues FROM PUBLIC, anon, authenticated;

CREATE FUNCTION chess_leagues.score_week(monday date)
RETURNS SETOF chess_leagues.results LANGUAGE sql STABLE SET search_path = '' AS $$
  WITH totals AS (
    SELECT entry.id, sum(entry.pts) AS points, count(*) AS games
    FROM public.rated_game_log l JOIN public.games g ON g.id=l.game_id
    CROSS JOIN LATERAL (VALUES
      (g.white_id, CASE g.result WHEN '1-0' THEN 3 WHEN '1/2-1/2' THEN 1 ELSE 0 END),
      (g.black_id, CASE g.result WHEN '0-1' THEN 3 WHEN '1/2-1/2' THEN 1 ELSE 0 END)
    ) AS entry(id,pts)
    JOIN public.profiles p ON p.id=entry.id
    WHERE l.processed_at >= (monday::timestamp AT TIME ZONE 'UTC')
      AND l.processed_at < ((monday+7)::timestamp AT TIME ZONE 'UTC')
      AND g.rated AND g.status='finished' AND g.result IN ('1-0','0-1','1/2-1/2')
    GROUP BY entry.id
  ), grouped AS (
    SELECT t.*, coalesce((SELECT r.next_tier FROM chess_leagues.results r
      WHERE r.player=t.id AND r.starts<monday ORDER BY r.starts DESC LIMIT 1),1) AS tier
    FROM totals t
  ), ranked AS (
    SELECT *, rank() OVER (PARTITION BY tier ORDER BY points DESC) AS place,
      rank() OVER (PARTITION BY tier ORDER BY points) AS bottom,
      greatest(1,count(*) OVER (PARTITION BY tier)/5) AS slots
    FROM grouped
  )
  SELECT monday,id,tier,points,games,place,
    CASE WHEN place<=slots AND bottom>slots THEN least(3,tier+1)
         WHEN bottom<=slots AND place>slots THEN greatest(1,tier-1)
         ELSE tier END
  FROM ranked;
$$;

CREATE FUNCTION chess_leagues.close_weeks() RETURNS void LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE monday date;
BEGIN
  SELECT starts INTO STRICT monday FROM chess_leagues.season FOR UPDATE;
  WHILE monday+7 <= (now() AT TIME ZONE 'UTC')::date LOOP
    INSERT INTO chess_leagues.results SELECT * FROM chess_leagues.score_week(monday);
    monday := monday+7;
    UPDATE chess_leagues.season SET starts=monday;
  END LOOP;
END;
$$;

-- Return only public names, scores and the caller's own marker.
CREATE FUNCTION chess_leagues.standings(previous_week boolean) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH period AS (
    SELECT CASE WHEN previous_week THEN starts-7 ELSE starts END AS monday FROM chess_leagues.season
  ), scores AS (
    SELECT r.* FROM period, chess_leagues.results r WHERE previous_week AND r.starts=period.monday
    UNION ALL
    SELECT s.* FROM period CROSS JOIN LATERAL chess_leagues.score_week(period.monday) s WHERE NOT previous_week
  ), players AS (
    SELECT s.*,coalesce(nullif(btrim(p.display_name),''),nullif(btrim(p.username),''),'Player') AS name,
      s.player IS NOT DISTINCT FROM (SELECT auth.uid()) AS mine
    FROM scores s JOIN public.profiles p ON p.id=s.player
  )
  SELECT jsonb_build_object('start',monday,'end',monday+7,
    'rows',coalesce((SELECT jsonb_agg(jsonb_build_object(
      'name',name,'mine',mine,'tier',tier,'place',place,'games',games,'points',points,
      'nextTier',next_tier) ORDER BY tier,place,name,player) FROM players),'[]'::jsonb))
  FROM period;
$$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA chess_leagues FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION chess_leagues.standings(boolean) TO anon, authenticated;
CREATE FUNCTION public.weekly_leagues(p_previous boolean DEFAULT false) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT chess_leagues.standings(coalesce(p_previous,false));
$$;
REVOKE ALL ON FUNCTION public.weekly_leagues(boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.weekly_leagues(boolean) TO anon, authenticated;
-- The first run after Monday midnight closes the week. Later runs safely catch up after downtime.
SELECT cron.schedule('chess-weekly-leagues','1 * * * *','SELECT chess_leagues.close_weeks();');
NOTIFY pgrst, 'reload schema';
COMMIT;

-- S71_02_Fair_Play
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE public.game_move_times (
  game_id uuid REFERENCES public.games(id) ON DELETE CASCADE,
  ply integer CHECK (ply >= 3),
  elapsed_ms bigint NOT NULL CHECK (elapsed_ms >= 0),
  PRIMARY KEY (game_id, ply)
);

CREATE TABLE public.fair_play_flags (
  game_id uuid PRIMARY KEY REFERENCES public.games(id) ON DELETE CASCADE,
  timing jsonb NOT NULL DEFAULT '[]',
  engine jsonb,
  scanned_by uuid,
  scanned_at timestamptz,
  reviewed_by uuid,
  reviewed_at timestamptz,
  review_note text
);
ALTER TABLE public.game_move_times ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fair_play_flags ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.game_move_times, public.fair_play_flags FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.record_fair_play() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE signals jsonb;
BEGIN
  IF NEW.daily_days IS NOT NULL OR OLD.status <> 'active' OR NOT OLD.clock_enabled THEN
    RETURN NEW;
  END IF;
  IF NEW.move_number = OLD.move_number + 1 AND NEW.move_number >= 3
     AND NEW.last_move_at > OLD.last_move_at THEN
    INSERT INTO public.game_move_times VALUES
      (NEW.id, NEW.move_number, floor(extract(epoch FROM NEW.last_move_at - OLD.last_move_at)*1000)::bigint)
    ON CONFLICT DO NOTHING;
  END IF;
  IF NEW.status = 'finished' THEN
    -- Server intervals include latency. Low variation is only a review signal.
    SELECT jsonb_agg(jsonb_build_object('side',CASE WHEN side=1 THEN 'White' ELSE 'Black' END,
      'samples',n,'mean',round(avg_ms),'spread',round(sd),'flag',avg_ms >= 2000 AND sd <= avg_ms*0.12))
    INTO signals FROM (
      SELECT ply%2 side, count(*) n, avg(elapsed_ms) avg_ms, stddev_pop(elapsed_ms) sd
      FROM public.game_move_times WHERE game_id=NEW.id AND ply>10
      GROUP BY ply%2 HAVING count(*)>=15
    ) s;
    IF signals IS NOT NULL THEN
      INSERT INTO public.fair_play_flags(game_id,timing) VALUES(NEW.id,signals)
      ON CONFLICT DO NOTHING;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.record_fair_play() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER games_fair_play AFTER UPDATE ON public.games FOR EACH ROW
WHEN (OLD.move_number IS DISTINCT FROM NEW.move_number OR OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION public.record_fair_play();

CREATE FUNCTION public.fair_play_list(p_tab text,p_page integer) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF NOT EXISTS(SELECT FROM public.platform_moderators WHERE user_id=auth.uid()) THEN
    RAISE EXCEPTION 'Moderator access required' USING ERRCODE='42501';
  END IF;
  RETURN (SELECT coalesce(jsonb_agg(x),'[]') FROM (
    SELECT g.id,g.pgn,g.move_number,g.white_id,g.black_id,g.updated_at,
      coalesce(w.username,w.display_name,'White') white_name,
      coalesce(b.username,b.display_name,'Black') black_name,
      f.timing,f.engine,f.scanned_at,f.review_note,f.reviewed_at,f.reviewed_by,f.scanned_by,
      flags.flagged
    FROM public.games g LEFT JOIN public.fair_play_flags f ON f.game_id=g.id
    LEFT JOIN public.profiles w ON w.id=g.white_id
    LEFT JOIN public.profiles b ON b.id=g.black_id
    CROSS JOIN LATERAL (SELECT coalesce(f.timing @> '[{"flag":true}]' OR f.engine @> '[{"flag":true}]',false) flagged) flags
    WHERE g.status='finished' AND g.daily_days IS NULL AND g.move_number>=39
      AND CASE p_tab WHEN 'open' THEN flags.flagged AND f.reviewed_at IS NULL
        WHEN 'pending' THEN f.engine IS NULL AND btrim(g.pgn)<>''
        WHEN 'reviewed' THEN f.reviewed_at IS NOT NULL
        WHEN 'clear' THEN f.engine IS NOT NULL AND NOT flags.flagged ELSE false END
    ORDER BY g.updated_at DESC,g.id LIMIT 10 OFFSET greatest(0,p_page)::bigint*10
  ) x);
END;
$$;

-- Summary submitted by a moderator's browser, never an authoritative finding.
CREATE FUNCTION public.fair_play_scan(p_game uuid,p_counts integer[]) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE n integer; i integer; matches integer; samples integer; summary jsonb:='[]';
BEGIN
  IF NOT EXISTS(SELECT FROM public.platform_moderators WHERE user_id=auth.uid()) THEN
    RAISE EXCEPTION 'Moderator access required' USING ERRCODE='42501';
  END IF;
  SELECT move_number INTO n FROM public.games WHERE id=p_game AND status='finished'
    AND daily_days IS NULL AND btrim(pgn)<>'' AND move_number>=39;
  IF n IS NULL OR array_dims(p_counts) IS DISTINCT FROM '[1:4]' THEN RAISE EXCEPTION 'Invalid game or scan'; END IF;
  FOR i IN 0..1 LOOP
    matches:=p_counts[1+2*i];
    samples:=p_counts[2+2*i];
    IF matches IS NULL OR samples IS NULL OR matches<0 OR matches>samples OR samples>(n-10+1-i)/2 THEN
      RAISE EXCEPTION 'Invalid sample';
    END IF;
    summary:=summary || jsonb_build_object('side',CASE WHEN i=0 THEN 'White' ELSE 'Black' END,
      'matches',matches,'samples',samples,'flag',samples>=15 AND matches>=0.9*samples);
  END LOOP;
  INSERT INTO public.fair_play_flags AS f(game_id,engine,scanned_at,scanned_by)
    VALUES(p_game,summary,clock_timestamp(),auth.uid())
    ON CONFLICT(game_id) DO UPDATE SET engine=excluded.engine,scanned_at=excluded.scanned_at,scanned_by=excluded.scanned_by
    WHERE f.engine IS NULL AND f.reviewed_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Already scanned'; END IF;
  RETURN summary @> '[{"flag":true}]';
END;
$$;

CREATE FUNCTION public.fair_play_review(p_game uuid,p_note text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF NOT EXISTS(SELECT FROM public.platform_moderators WHERE user_id=auth.uid()) THEN
    RAISE EXCEPTION 'Moderator access required' USING ERRCODE='42501';
  END IF;
  IF coalesce(length(btrim(p_note)),0) NOT BETWEEN 3 AND 500 THEN RAISE EXCEPTION 'Enter review notes'; END IF;
  UPDATE public.fair_play_flags f SET reviewed_at=clock_timestamp(),reviewed_by=auth.uid(),review_note=btrim(p_note)
    FROM public.games g WHERE f.game_id=p_game AND g.id=p_game AND g.status='finished'
    AND auth.uid() NOT IN (g.white_id,g.black_id) AND f.reviewed_at IS NULL
    AND (f.engine IS NOT NULL OR btrim(g.pgn)='')
    AND (f.timing @> '[{"flag":true}]' OR f.engine @> '[{"flag":true}]');
  IF NOT FOUND THEN RAISE EXCEPTION 'Review unavailable'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.fair_play_list(text,integer),public.fair_play_scan(uuid,integer[]),public.fair_play_review(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fair_play_list(text,integer),public.fair_play_scan(uuid,integer[]),public.fair_play_review(uuid,text) TO authenticated;
COMMIT;

SELECT (SELECT count(*) FROM pg_class WHERE oid IN ('public.game_move_times'::regclass,'public.fair_play_flags'::regclass) AND relrowsecurity) rls_tables,
  EXISTS(SELECT FROM pg_trigger WHERE tgrelid='public.games'::regclass AND tgname='games_fair_play' AND tgenabled='O') timing_enabled,
  has_function_privilege('authenticated','public.fair_play_list(text,integer)','EXECUTE') player_can_call,
  has_function_privilege('anon','public.fair_play_list(text,integer)','EXECUTE') guest_can_call,
  has_table_privilege('authenticated','public.fair_play_flags','SELECT') direct_read,
  (SELECT count(*) FROM public.games WHERE status='finished' AND daily_days IS NULL AND move_number>=39 AND btrim(pgn)<>'') eligible_games;

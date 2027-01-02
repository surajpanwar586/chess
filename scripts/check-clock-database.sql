-- This fixture belongs only in the temporary check-schema.mjs cluster.
BEGIN;
DO $$
DECLARE
  w uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  g public.games%rowtype;
  material_draw boolean;
  position_text text;
BEGIN
  IF current_setting('chess.disposable',true) IS DISTINCT FROM 'yes' THEN
    RAISE EXCEPTION 'Disposable fixture required';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname='chess-game-cleanup' AND active) THEN
    RAISE EXCEPTION 'Cleanup disabled on fresh database';
  END IF;
  INSERT INTO auth.users(id) VALUES (w),(b);
  FOREACH material_draw IN ARRAY ARRAY[false,true] LOOP
    position_text := CASE WHEN material_draw THEN '7k/8/8/8/8/8/Q7/K7 w - - 0 2'
      ELSE 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2' END;
    INSERT INTO public.games(white_id,black_id,status,move_number,fen,clock_enabled,initial_time_seconds)
    VALUES(w,b,'active',2,position_text,false,60) RETURNING * INTO g;
    UPDATE public.games SET last_move_at=clock_timestamp()-interval '70 seconds',
      clock_enabled=true WHERE id=g.id;
    BEGIN
      UPDATE public.games SET move_number=3 WHERE id=g.id;
      RAISE EXCEPTION 'Late move accepted';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL;
    END;
    PERFORM public.process_inactive_games();
    SELECT * INTO STRICT g FROM public.games WHERE id=g.id;
    IF g.status <> 'finished' OR g.result IS DISTINCT FROM
      (CASE WHEN material_draw THEN '1/2-1/2' ELSE '0-1' END) THEN
      RAISE EXCEPTION 'Unexpected timeout result % %',g.status,g.result;
    END IF;
  END LOOP;
  IF public.process_inactive_games() <> 0 THEN RAISE EXCEPTION 'Repeated cleanup'; END IF;
  INSERT INTO public.games(white_id,black_id,status,initial_time_seconds,increment_seconds)
  VALUES(w,b,'active',180,2) RETURNING * INTO g;
  UPDATE public.games SET move_number=1 WHERE id=g.id;
  UPDATE public.games SET move_number=2 WHERE id=g.id RETURNING * INTO g;
  IF g.white_remaining_ms <> 180000 OR g.black_remaining_ms <> 180000 THEN
    RAISE EXCEPTION 'Clocks started too early';
  END IF;
  UPDATE public.games SET move_number=3 WHERE id=g.id RETURNING * INTO g;
  IF g.white_remaining_ms NOT BETWEEN 180001 AND 182000 OR g.black_remaining_ms <> 180000 THEN
    RAISE EXCEPTION 'Increment or side mismatch';
  END IF;
END;
$$;
ROLLBACK;

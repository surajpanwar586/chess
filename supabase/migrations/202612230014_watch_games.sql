-- S40_03_Create_Spectator_Feed
-- Public viewing includes active friend games and matchmaking games.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE public.spectator_games (
  id uuid PRIMARY KEY REFERENCES public.games(id) ON DELETE CASCADE,
  white_name text NOT NULL,
  black_name text NOT NULL,
  status text NOT NULL CHECK (status IN ('active','finished','aborted')),
  fen text NOT NULL,
  move_number integer NOT NULL,
  state_version bigint NOT NULL,
  initial_time_seconds integer NOT NULL,
  increment_seconds integer NOT NULL,
  white_remaining_ms bigint,
  black_remaining_ms bigint,
  last_move_at timestamptz,
  result text,
  end_reason text,
  updated_at timestamptz NOT NULL
);

CREATE INDEX spectator_games_status_time
  ON public.spectator_games (status, updated_at DESC);
ALTER TABLE public.spectator_games ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.spectator_games FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.spectator_games TO anon, authenticated;

-- Allow a short window for final results and reconnects.
CREATE POLICY "Watch active games and recent results"
  ON public.spectator_games FOR SELECT TO anon, authenticated
  USING (status = 'active' OR updated_at > now() - interval '10 minutes');

-- Internal helper shared by the initial import and the trigger.
CREATE FUNCTION public.write_spectator_game(g public.games)
RETURNS void LANGUAGE sql SET search_path = ''
AS $$
  INSERT INTO public.spectator_games (
    id, white_name, black_name, status, fen, move_number, state_version,
    initial_time_seconds, increment_seconds, white_remaining_ms,
    black_remaining_ms, last_move_at, result, end_reason, updated_at
  )
  SELECT g.id,
    coalesce(nullif(btrim(w.display_name),''),nullif(w.username,''),'White'),
    coalesce(nullif(btrim(b.display_name),''),nullif(b.username,''),'Black'),
    g.status, g.fen, g.move_number, g.state_version,
    g.initial_time_seconds, g.increment_seconds, g.white_remaining_ms,
    g.black_remaining_ms, g.last_move_at, g.result, g.end_reason, g.updated_at
  FROM (SELECT 1) AS seed
  LEFT JOIN public.profiles w ON w.id = g.white_id
  LEFT JOIN public.profiles b ON b.id = g.black_id
  ON CONFLICT (id) DO UPDATE SET
    white_name = excluded.white_name, black_name = excluded.black_name,
    status = excluded.status, fen = excluded.fen,
    move_number = excluded.move_number, state_version = excluded.state_version,
    white_remaining_ms = excluded.white_remaining_ms,
    black_remaining_ms = excluded.black_remaining_ms,
    last_move_at = excluded.last_move_at, result = excluded.result,
    end_reason = excluded.end_reason, updated_at = excluded.updated_at;
$$;
REVOKE ALL ON FUNCTION public.write_spectator_game(public.games)
  FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.sync_spectator_game()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NEW.status = 'active' THEN
    IF TG_OP = 'INSERT' OR OLD.status <> 'active' THEN
      -- Prune expired results in small batches as new games begin.
      DELETE FROM public.spectator_games WHERE id IN (
        SELECT id FROM public.spectator_games
        WHERE status IN ('finished','aborted')
          AND updated_at <= now() - interval '10 minutes'
        ORDER BY updated_at, id LIMIT 50 FOR UPDATE SKIP LOCKED
      );
    END IF;
    PERFORM public.write_spectator_game(NEW);
  ELSIF TG_OP = 'UPDATE' AND OLD.status = 'active'
        AND NEW.status IN ('finished','aborted') THEN
    PERFORM public.write_spectator_game(NEW);
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.sync_spectator_game()
  FROM PUBLIC, anon, authenticated;

CREATE TRIGGER games_sync_spectators
AFTER INSERT OR UPDATE ON public.games
FOR EACH ROW EXECUTE FUNCTION public.sync_spectator_game();

DO $$
BEGIN
  PERFORM public.write_spectator_game(g) FROM public.games g WHERE g.status = 'active';
END;
$$;
ALTER PUBLICATION supabase_realtime ADD TABLE public.spectator_games;
COMMIT;

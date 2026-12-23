-- S38_02_Create_Matchmaking_Queue
BEGIN;

CREATE TABLE public.matchmaking_queue (

  user_id uuid PRIMARY KEY
    REFERENCES auth.users(id)
    ON DELETE CASCADE,

  ticket_id uuid NOT NULL UNIQUE
    DEFAULT gen_random_uuid(),

  initial_time_seconds integer NOT NULL,

  increment_seconds integer NOT NULL,

  rating_snapshot integer NOT NULL
    DEFAULT 1200,

  queued_at timestamptz NOT NULL
    DEFAULT now(),

  last_seen_at timestamptz NOT NULL
    DEFAULT now(),

  matched_game_id uuid
    REFERENCES public.games(id)
    ON DELETE CASCADE,

  CONSTRAINT matchmaking_time_control_check
  CHECK (
    (initial_time_seconds, increment_seconds)
    IN (
      -- Bullet
      (60, 0),
      (120, 1),

      -- Blitz
      (180, 0),
      (180, 2),
      (300, 0),

      -- Rapid
      (600, 0),
      (900, 10),
      (1800, 0)
    )
  )
);

-- Find waiting players efficiently.
CREATE INDEX matchmaking_waiting_idx
ON public.matchmaking_queue (
  initial_time_seconds,
  increment_seconds,
  queued_at
)
WHERE matched_game_id IS NULL;

-- Find matched games efficiently.
CREATE INDEX matchmaking_game_idx
ON public.matchmaking_queue (
  matched_game_id
)
WHERE matched_game_id IS NOT NULL;

-- Enable row-level security.
ALTER TABLE public.matchmaking_queue
ENABLE ROW LEVEL SECURITY;

-- Restrict direct table access.
REVOKE ALL ON public.matchmaking_queue
FROM PUBLIC, anon, authenticated, service_role;

COMMIT;
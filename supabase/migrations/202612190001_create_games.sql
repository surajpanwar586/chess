BEGIN;

-- Create the online games table.
CREATE TABLE public.games (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    white_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    black_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,

    fen text NOT NULL DEFAULT
        'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',

    pgn text NOT NULL DEFAULT '',

    status text NOT NULL DEFAULT 'waiting',

    result text,
    end_reason text,

    initial_time_seconds integer NOT NULL DEFAULT 600,
    increment_seconds integer NOT NULL DEFAULT 0,

    rated boolean NOT NULL DEFAULT false,

    move_number integer NOT NULL DEFAULT 0,

    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),

    -- At least one player must exist.
    CONSTRAINT games_has_player_check
        CHECK (white_id IS NOT NULL OR black_id IS NOT NULL),

    -- Prevent playing against the same account.
    CONSTRAINT games_distinct_players_check
        CHECK (white_id IS DISTINCT FROM black_id),

    CONSTRAINT games_status_check
        CHECK (status IN (
            'waiting',
            'active',
            'finished',
            'aborted'
        )),

    -- Waiting games must have one available color.
    CONSTRAINT games_waiting_players_check
        CHECK (
            status <> 'waiting'
            OR white_id IS NULL
            OR black_id IS NULL
        ),

    -- Active and finished games require two players.
    CONSTRAINT games_required_players_check
        CHECK (
            status NOT IN ('active', 'finished')
            OR (
                white_id IS NOT NULL
                AND black_id IS NOT NULL
            )
        ),

    CONSTRAINT games_result_check
        CHECK (
            result IS NULL
            OR result IN ('1-0', '0-1', '1/2-1/2')
        ),

    CONSTRAINT games_result_status_check
        CHECK (
            (status = 'finished' AND result IS NOT NULL)
            OR
            (status <> 'finished' AND result IS NULL)
        ),

    CONSTRAINT games_end_reason_check
        CHECK (
            (
                status IN ('finished', 'aborted')
                AND end_reason IS NOT NULL
                AND btrim(end_reason) <> ''
            )
            OR
            (
                status IN ('waiting', 'active')
                AND end_reason IS NULL
            )
        ),

    CONSTRAINT games_initial_time_check
        CHECK (initial_time_seconds > 0),

    CONSTRAINT games_increment_check
        CHECK (increment_seconds >= 0),

    CONSTRAINT games_move_number_check
        CHECK (move_number >= 0),

    CONSTRAINT games_fen_check
        CHECK (btrim(fen) <> '')
);

-- Indexes for player game lookups.
CREATE INDEX games_white_id_idx
    ON public.games (white_id);

CREATE INDEX games_black_id_idx
    ON public.games (black_id);

-- Automatically maintain updated_at.
CREATE FUNCTION public.set_games_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at := pg_catalog.now();
    RETURN NEW;
END;
$$;

CREATE TRIGGER games_updated_at
BEFORE UPDATE ON public.games
FOR EACH ROW
EXECUTE FUNCTION public.set_games_updated_at();

REVOKE EXECUTE
ON FUNCTION public.set_games_updated_at()
FROM PUBLIC, anon, authenticated;

-- Enable Row Level Security.
ALTER TABLE public.games
ENABLE ROW LEVEL SECURITY;

-- Remove default table permissions.
REVOKE ALL ON TABLE public.games
FROM PUBLIC, anon, authenticated, service_role;

-- Authenticated browsers may only read.
GRANT SELECT ON TABLE public.games
TO authenticated;

-- Trusted backend functions may create and update games.
GRANT SELECT, INSERT, UPDATE ON TABLE public.games
TO service_role;

-- Players can only read their own games.
CREATE POLICY "Players can read their own games"
ON public.games
FOR SELECT
TO authenticated
USING (
    (SELECT auth.uid()) = white_id
    OR
    (SELECT auth.uid()) = black_id
);

COMMIT;
BEGIN;

ALTER TABLE public.games
    ADD COLUMN draw_offered_by uuid,
    ADD COLUMN rematch_offered_by uuid,
    ADD COLUMN rematch_game_id uuid
        REFERENCES public.games(id)
        ON DELETE SET NULL,
    ADD COLUMN state_version bigint
        NOT NULL DEFAULT 0;

-- Only participating players can offer a draw.
ALTER TABLE public.games
ADD CONSTRAINT games_draw_offer_check
CHECK (
    draw_offered_by IS NULL
    OR (
        status = 'active'
        AND (
            draw_offered_by IS NOT DISTINCT FROM white_id
            OR draw_offered_by IS NOT DISTINCT FROM black_id
        )
    )
);

-- Rematches are available after completed games.
ALTER TABLE public.games
ADD CONSTRAINT games_rematch_offer_check
CHECK (
    rematch_offered_by IS NULL
    OR (
        status IN ('finished', 'aborted')
        AND white_id IS NOT NULL
        AND black_id IS NOT NULL
        AND rematch_game_id IS NULL
        AND (
            rematch_offered_by IS NOT DISTINCT FROM white_id
            OR rematch_offered_by IS NOT DISTINCT FROM black_id
        )
    )
);

-- Prevent invalid rematch links.
ALTER TABLE public.games
ADD CONSTRAINT games_rematch_link_check
CHECK (
    rematch_game_id IS NULL
    OR (
        status IN ('finished', 'aborted')
        AND rematch_game_id <> id
    )
);

ALTER TABLE public.games
ADD CONSTRAINT games_state_version_check
CHECK (state_version >= 0);

-- Prevent multiple games pointing to the same rematch.
CREATE UNIQUE INDEX games_rematch_game_id_idx
ON public.games (rematch_game_id)
WHERE rematch_game_id IS NOT NULL;

-- Maintain the game state version and clear expired offers.
CREATE FUNCTION public.update_online_game_state()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.state_version := OLD.state_version + 1;

    -- A completed or aborted game cannot retain a draw offer.
    IF NEW.status <> 'active' THEN
        NEW.draw_offered_by := NULL;
    END IF;

    -- An opponent's move declines a pending draw offer.
    IF NEW.move_number > OLD.move_number
       AND OLD.draw_offered_by IS NOT NULL THEN

        IF (
            OLD.move_number % 2 = 0
            AND OLD.draw_offered_by = OLD.black_id
        ) OR (
            OLD.move_number % 2 = 1
            AND OLD.draw_offered_by = OLD.white_id
        ) THEN
            NEW.draw_offered_by := NULL;
        END IF;

    END IF;

    -- Clear the rematch request after acceptance.
    IF NEW.rematch_game_id IS NOT NULL THEN
        NEW.rematch_offered_by := NULL;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER games_update_online_state
BEFORE UPDATE ON public.games
FOR EACH ROW
EXECUTE FUNCTION public.update_online_game_state();

REVOKE EXECUTE
ON FUNCTION public.update_online_game_state()
FROM PUBLIC, anon, authenticated;

COMMIT;
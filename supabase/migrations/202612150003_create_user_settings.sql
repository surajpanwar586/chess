
-- Session 25: Saved User Settings
-- Date: 15 December 2026
-- Already applied to the existing Supabase database.
-- Do not execute again on the existing database.

BEGIN;

CREATE TABLE public.user_settings (
  user_id UUID PRIMARY KEY
    REFERENCES auth.users(id) ON DELETE CASCADE,

  board_theme TEXT NOT NULL DEFAULT 'green'
    CHECK (
      board_theme IN (
        'green',
        'brown',
        'blue',
        'midnight',
        'gold',
        'grey'
      )
    ),

  piece_theme TEXT NOT NULL DEFAULT 'cburnett'
    CHECK (
      piece_theme IN (
        'cburnett',
        'chessnut',
        'merida',
        'fantasy',
        'spatial',
        'celtic'
      )
    ),

  sound_enabled BOOLEAN NOT NULL DEFAULT true,

  show_legal_moves BOOLEAN NOT NULL DEFAULT true,

  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);


-- Enable Row Level Security.

ALTER TABLE public.user_settings
ENABLE ROW LEVEL SECURITY;


-- Restrict table permissions.

REVOKE ALL ON TABLE public.user_settings
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE
ON TABLE public.user_settings
TO authenticated;


-- Allow users to read their own settings.

CREATE POLICY "Users can read their own settings"
ON public.user_settings
FOR SELECT
TO authenticated
USING (
  (SELECT auth.uid()) = user_id
);


-- Allow users to initialize their own settings.

CREATE POLICY "Users can insert their own settings"
ON public.user_settings
FOR INSERT
TO authenticated
WITH CHECK (
  (SELECT auth.uid()) = user_id
);


-- Allow users to update their own settings.

CREATE POLICY "Users can update their own settings"
ON public.user_settings
FOR UPDATE
TO authenticated
USING (
  (SELECT auth.uid()) = user_id
)
WITH CHECK (
  (SELECT auth.uid()) = user_id
);


-- Maintain automatic update timestamps.

CREATE FUNCTION public.set_user_settings_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = pg_catalog.now();
  RETURN NEW;
END;
$$;


CREATE TRIGGER user_settings_updated_at
BEFORE INSERT OR UPDATE
ON public.user_settings
FOR EACH ROW
EXECUTE FUNCTION
  public.set_user_settings_updated_at();


-- Prevent direct execution by application users.

REVOKE EXECUTE
ON FUNCTION public.set_user_settings_updated_at()
FROM PUBLIC, anon, authenticated;

COMMIT;

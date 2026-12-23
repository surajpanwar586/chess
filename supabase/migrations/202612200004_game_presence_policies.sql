-- S32_02_Configure_Game_Presence_Policies
-- Two private topics per active game: game-presence:<game UUID>:white or :black.
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_class
    WHERE oid = 'realtime.messages'::regclass AND relrowsecurity
  ) THEN
    RAISE EXCEPTION 'Expected RLS on realtime.messages. No policies changed.';
  END IF;
END;
$$;

DROP POLICY IF EXISTS "s32_read_game_presence" ON realtime.messages;
DROP POLICY IF EXISTS "s32_publish_own_presence" ON realtime.messages;

CREATE POLICY "s32_read_game_presence"
ON realtime.messages FOR SELECT TO authenticated
USING (
  extension = 'presence'
  AND EXISTS (
    SELECT 1 FROM public.games AS g
    WHERE g.status = 'active'
      AND (SELECT auth.uid()) IN (g.white_id, g.black_id)
      AND (SELECT realtime.topic()) IN (
        'game-presence:' || g.id::text || ':white',
        'game-presence:' || g.id::text || ':black'
      )
  )
);

CREATE POLICY "s32_publish_own_presence"
ON realtime.messages FOR INSERT TO authenticated
WITH CHECK (
  extension = 'presence'
  AND EXISTS (
    SELECT 1 FROM public.games AS g
    WHERE g.status = 'active'
      AND (SELECT auth.uid()) IN (g.white_id, g.black_id)
      AND (SELECT realtime.topic()) = 'game-presence:' || g.id::text ||
        CASE WHEN g.white_id = (SELECT auth.uid()) THEN ':white' ELSE ':black' END
  )
);

COMMIT;

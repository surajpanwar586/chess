-- Session 103. Only preset codes are stored. Artwork stays on the client.
BEGIN;
SET LOCAL lock_timeout='5s';
ALTER TABLE public.profiles ADD COLUMN flair text
  CHECK (flair IN ('comet','fort','bloom','summit','spark','orbit'));
GRANT SELECT(flair) ON public.profiles TO anon,authenticated;

CREATE FUNCTION public.set_player_flair(p_player uuid,p_flair text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  UPDATE public.profiles SET flair=p_flair
  WHERE id=p_player AND id=auth.uid() AND nullif(btrim(username),'') IS NOT NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sign in and save a username first.'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.set_player_flair(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.set_player_flair(uuid,text) TO authenticated;

ALTER TABLE public.game_messages DROP CONSTRAINT game_messages_phrase_check;
ALTER TABLE public.game_messages ADD CONSTRAINT game_messages_phrase_check CHECK (phrase IN
  ('Good luck!', 'Have fun!', 'Nice move!', 'Well played!', 'Thanks!', 'Good game!',
   ':cheer:', ':wow:', ':think:', ':grin:', ':respect:', ':focus:'));

-- Extend only the allowlist. Keep the existing mute, block, cooldown and player checks intact.
DO $migration$
DECLARE
  fn text:=pg_get_functiondef('public.game_chat(uuid,text,text)'::regprocedure);
  original text:=$list$'Thanks!', 'Good game!')$list$;
  expanded text:=$list$'Thanks!', 'Good game!', ':cheer:', ':wow:', ':think:', ':grin:', ':respect:', ':focus:')$list$;
BEGIN
  IF strpos(fn,original)=0 THEN RAISE EXCEPTION 'Unexpected game chat definition'; END IF;
  EXECUTE replace(fn,original,expanded);
END $migration$;
NOTIFY pgrst,'reload schema';
COMMIT;

-- Session 111. The directory is independent of private classroom rooms.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE public.coach_directory (
  player uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  specialty text NOT NULL CHECK(char_length(specialty) BETWEEN 3 AND 120),
  languages text NOT NULL CHECK(char_length(languages) BETWEEN 2 AND 60),
  approved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.coach_directory ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.coach_directory FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.list_chess_coaches()
RETURNS TABLE(username text,display_name text,specialty text,languages text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT p.username,p.display_name,c.specialty,c.languages FROM public.coach_directory c
    JOIN public.profiles p ON p.id=c.player
    WHERE p.username ~ '^[a-z0-9_]{3,30}$' AND NOT EXISTS(SELECT FROM public.play_bans b WHERE b.user_id=p.id)
    ORDER BY p.username
$$;

CREATE FUNCTION public.edit_chess_coach(p_action text,p_username text,p_specialty text DEFAULT NULL,
  p_languages text DEFAULT NULL,p_permission boolean DEFAULT false)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE target uuid; editor boolean:=public.can_publish_news();
BEGIN
  SELECT id INTO target FROM public.profiles WHERE username=lower(btrim(p_username)) AND username ~ '^[a-z0-9_]{3,30}$';
  IF target IS NULL OR auth.uid() IS NULL THEN RAISE EXCEPTION 'Invalid player'; END IF;
  IF p_action='remove' AND (target=auth.uid() OR editor) THEN
    DELETE FROM public.coach_directory WHERE player=target;
    RETURN FOUND;
  END IF;
  IF p_action IS DISTINCT FROM 'list' OR NOT editor OR p_permission IS NOT TRUE OR
    EXISTS(SELECT FROM public.play_bans WHERE user_id=target) THEN RAISE EXCEPTION 'Approval required'; END IF;
  INSERT INTO public.coach_directory(player,specialty,languages,approved_by)
    VALUES(target,btrim(regexp_replace(p_specialty,'[[:space:]]+',' ','g')),
      btrim(regexp_replace(p_languages,'[[:space:]]+',' ','g')),auth.uid())
    ON CONFLICT(player) DO UPDATE SET specialty=excluded.specialty,languages=excluded.languages,
      approved_by=excluded.approved_by,approved_at=now();
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.list_chess_coaches(),public.edit_chess_coach(text,text,text,text,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.list_chess_coaches() TO anon,authenticated;
GRANT EXECUTE ON FUNCTION public.edit_chess_coach(text,text,text,text,boolean) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;

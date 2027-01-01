-- Session 109. Use existing editorial and moderation roles together.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE public.chess_news (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 120 AND title ~ '[^[:space:]]'),
  body text NOT NULL CHECK (char_length(body) BETWEEN 10 AND 6000 AND body ~ '[^[:space:]]'),
  published_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  withdrawn_at timestamptz
);
CREATE INDEX chess_news_latest ON public.chess_news(published_at DESC) WHERE withdrawn_at IS NULL;
ALTER TABLE public.chess_news ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.chess_news FROM PUBLIC,anon,authenticated;
GRANT SELECT(id,title,body,published_at) ON public.chess_news TO anon,authenticated;
CREATE POLICY published_news ON public.chess_news FOR SELECT TO anon,authenticated USING(withdrawn_at IS NULL);

CREATE FUNCTION public.can_publish_news() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT EXISTS(SELECT FROM public.lesson_admins a JOIN public.platform_moderators m USING(user_id)
    WHERE a.user_id=auth.uid() AND NOT EXISTS(SELECT FROM public.play_bans b WHERE b.user_id=a.user_id))
$$;
CREATE FUNCTION public.edit_chess_news(p_action text,p_id uuid DEFAULT NULL,p_title text DEFAULT NULL,p_body text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE article uuid;
BEGIN
  IF NOT public.can_publish_news() THEN RAISE EXCEPTION 'News admin required' USING ERRCODE='42501'; END IF;
  IF p_action='publish' THEN
    INSERT INTO public.chess_news(author_id,title,body)
      VALUES(auth.uid(),btrim(regexp_replace(p_title,'[[:space:]]+',' ','g')),btrim(p_body))
      RETURNING id INTO article;
  ELSIF p_action='withdraw' THEN
    UPDATE public.chess_news SET withdrawn_at=clock_timestamp()
      WHERE id=p_id AND withdrawn_at IS NULL RETURNING id INTO article;
  END IF;
  IF article IS NULL THEN RAISE EXCEPTION 'Invalid news action or article'; END IF;
  RETURN article;
END $$;
REVOKE ALL ON FUNCTION public.can_publish_news(),public.edit_chess_news(text,uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.can_publish_news(),public.edit_chess_news(text,uuid,text,text) TO authenticated;

-- Match the public leaderboard threshold. Keep raw player ratings private.
CREATE FUNCTION public.chess_player_card(p_username text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT jsonb_build_object('username',p.username,'display_name',p.display_name,'bio',p.bio,
    'country',p.country,'flair',p.flair,'ratings',coalesce((
      SELECT jsonb_object_agg(r.pool,jsonb_build_object('rating',round(r.rating::numeric,2),'games',r.games_played))
      FROM public.player_ratings r WHERE r.user_id=p.id AND r.games_played>=10
        AND r.pool IN ('bullet','blitz','rapid')
    ),'{}'::jsonb))
  FROM public.profiles p WHERE p.username=lower(btrim(p_username)) AND p.username ~ '^[a-z0-9_]{3,30}$'
$$;
REVOKE ALL ON FUNCTION public.chess_player_card(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.chess_player_card(text) TO anon,authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;

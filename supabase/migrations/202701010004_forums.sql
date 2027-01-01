-- Session 100. Only the two RPCs expose forum data.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE public.forum_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic uuid REFERENCES public.forum_posts(id),
  author uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  title text,
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 3000),
  posted timestamptz NOT NULL DEFAULT now(),
  removed timestamptz,
  removed_by uuid,
  CHECK ((topic IS NULL AND title IS NOT NULL AND length(title) BETWEEN 3 AND 120)
      OR (topic IS NOT NULL AND title IS NULL))
);
CREATE INDEX forum_thread ON public.forum_posts(topic,posted,id) WHERE removed IS NULL;
CREATE INDEX forum_author ON public.forum_posts(author,posted);
CREATE TABLE public.forum_reports (
  post uuid REFERENCES public.forum_posts(id) NOT NULL,
  reporter uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK(reason IN ('Spam','Abuse','Other')),
  created timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid,
  PRIMARY KEY(post,reporter)
);
ALTER TABLE public.forum_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.forum_posts,public.forum_reports FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.forum_read(p_topic uuid DEFAULT NULL,p_queue boolean DEFAULT false,p_page integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE
  uid uuid:=auth.uid();
  moderator boolean:=EXISTS(SELECT FROM public.platform_moderators WHERE user_id=uid);
  heading text;
  items jsonb;
BEGIN
  IF p_queue AND NOT moderator THEN RAISE EXCEPTION 'Moderator required'; END IF;
  IF p_topic IS NOT NULL THEN
    SELECT title INTO heading FROM public.forum_posts WHERE id=p_topic AND topic IS NULL AND removed IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Topic unavailable'; END IF;
  END IF;
  SELECT coalesce(jsonb_agg(row_data),'[]') INTO items FROM (
    SELECT f.id,f.topic,f.title,f.body,f.posted,coalesce(p.username,'Former player') AS name,
      coalesce(f.author=uid,false) AS mine,
      EXISTS(SELECT FROM public.forum_reports WHERE post=f.id AND reporter=uid) AS reported,
      CASE WHEN p_queue THEN (SELECT string_agg(DISTINCT reason,', ') FROM public.forum_reports
        WHERE post=f.id AND reviewed_by IS NULL) END AS reasons,
      (SELECT count(*) FROM public.forum_posts WHERE topic=f.id AND removed IS NULL) AS replies
    FROM public.forum_posts f LEFT JOIN public.profiles p ON p.id=f.author
    WHERE f.removed IS NULL AND CASE
      WHEN p_queue THEN EXISTS(SELECT FROM public.forum_reports WHERE post=f.id AND reviewed_by IS NULL)
      WHEN p_topic IS NULL THEN f.topic IS NULL
      ELSE f.id=p_topic OR f.topic=p_topic END
    ORDER BY CASE WHEN p_topic IS NOT NULL THEN f.id=p_topic END DESC,
      CASE WHEN p_topic IS NOT NULL THEN f.posted END ASC, f.posted DESC,f.id
    LIMIT 21 OFFSET least(greatest(p_page,0),100000)*20
  ) row_data;
  RETURN jsonb_build_object('moderator',moderator,'heading',heading,'items',items);
END $$;

CREATE FUNCTION public.forum_write(p_action text,p_id uuid DEFAULT NULL,p_title text DEFAULT NULL,p_body text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  uid uuid:=auth.uid();
  target public.forum_posts;
  result uuid;
BEGIN
  IF uid IS NULL OR NOT EXISTS(SELECT FROM public.profiles WHERE id=uid AND username IS NOT NULL)
    THEN RAISE EXCEPTION 'Sign in and choose a username'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,100));
  IF p_action IN ('remove','dismiss') AND NOT EXISTS(SELECT FROM public.platform_moderators WHERE user_id=uid)
    THEN RAISE EXCEPTION 'Moderator required'; END IF;
  IF p_action IS DISTINCT FROM 'topic' THEN
    SELECT * INTO target FROM public.forum_posts WHERE id=p_id AND removed IS NULL FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Post unavailable'; END IF;
  END IF;
  IF p_action IN ('topic','reply') THEN
    IF target.topic IS NOT NULL THEN RAISE EXCEPTION 'Reply to the topic'; END IF;
    IF EXISTS(SELECT FROM public.play_bans WHERE user_id=uid) THEN RAISE EXCEPTION 'Posting unavailable'; END IF;
    IF (SELECT count(*) FROM public.forum_posts WHERE author=uid AND posted>now()-interval '1 minute')>=5
      THEN RAISE EXCEPTION 'Please wait before posting again'; END IF;
    IF p_body IS NULL OR p_body !~ '[^[:space:]]' OR length(p_body)>3000 OR
       (p_action='topic' AND (p_title IS NULL OR length(btrim(p_title)) NOT BETWEEN 3 AND 120 OR p_title !~ '[^[:space:]]'))
      THEN RAISE EXCEPTION 'Check the title and message'; END IF;
    INSERT INTO public.forum_posts(topic,author,title,body)
      VALUES(target.id,uid,CASE WHEN p_action='topic' THEN btrim(p_title) END,btrim(p_body))
      RETURNING id INTO result;
    RETURN result;
  ELSIF p_action='report' THEN
    IF target.author=uid THEN RAISE EXCEPTION 'Cannot report your own post'; END IF;
    INSERT INTO public.forum_reports(post,reporter,reason) VALUES(p_id,uid,p_body) ON CONFLICT DO NOTHING;
  ELSIF p_action IN ('dismiss','remove') THEN
    IF p_action='remove' THEN
      UPDATE public.forum_posts SET removed=now(),removed_by=uid
        WHERE removed IS NULL AND (id=p_id OR topic=p_id);
    END IF;
    UPDATE public.forum_reports SET reviewed_by=uid WHERE reviewed_by IS NULL AND
      (post=p_id OR (p_action='remove' AND post IN (SELECT id FROM public.forum_posts WHERE topic=p_id)));
  ELSE RAISE EXCEPTION 'Unknown action'; END IF;
  RETURN p_id;
END $$;
REVOKE ALL ON FUNCTION public.forum_read(uuid,boolean,integer),public.forum_write(text,uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.forum_read(uuid,boolean,integer) TO anon,authenticated;
GRANT EXECUTE ON FUNCTION public.forum_write(text,uuid,text,text) TO authenticated;
COMMIT;

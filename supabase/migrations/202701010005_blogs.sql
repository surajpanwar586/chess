-- Session 101. Plain text sections and optional position diagrams.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE public.blog_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  title text NOT NULL CHECK(length(title) BETWEEN 3 AND 120),
  sections jsonb NOT NULL,
  published timestamptz NOT NULL DEFAULT now(),
  hidden_at timestamptz,
  hidden_by uuid
);
CREATE INDEX blog_feed ON public.blog_posts(published DESC,id) WHERE hidden_at IS NULL;
CREATE INDEX blog_author ON public.blog_posts(author,published);
ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.blog_posts FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.blog_read(p_id uuid DEFAULT NULL,p_page integer DEFAULT 0)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT coalesce(jsonb_agg(entry),'[]'::jsonb) FROM (
    SELECT b.id,b.title,b.published,coalesce(p.username,'Former player') AS name,
      CASE WHEN p_id IS NULL THEN left(b.sections->0->>'text',180) END AS excerpt,
      CASE WHEN p_id IS NOT NULL THEN b.sections END AS sections,
      coalesce(b.author=auth.uid(),false) OR EXISTS(
        SELECT FROM public.platform_moderators WHERE user_id=auth.uid()
      ) AS removable
    FROM public.blog_posts b LEFT JOIN public.profiles p ON b.author=p.id
    WHERE hidden_at IS NULL AND (p_id IS NULL OR b.id=p_id)
    ORDER BY b.published DESC,b.id LIMIT 11 OFFSET least(greatest(p_page,0),10000)*10
  ) entry;
$$;

CREATE FUNCTION public.blog_publish(p_title text,p_sections jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  uid uuid:=auth.uid();
  part jsonb;
  result uuid;
BEGIN
  IF uid IS NULL OR NOT EXISTS(SELECT FROM public.profiles WHERE id=uid AND btrim(username)<>'')
    THEN RAISE EXCEPTION 'Sign in and choose a username before publishing.'; END IF;
  IF EXISTS(SELECT FROM public.play_bans WHERE user_id=uid) THEN RAISE EXCEPTION 'Publishing unavailable.'; END IF;
  IF p_title IS NULL OR length(btrim(p_title)) NOT BETWEEN 3 AND 120 OR p_title !~ '[^[:space:]]'
    OR jsonb_typeof(p_sections) IS DISTINCT FROM 'array' OR length(p_sections::text)>40000
    THEN RAISE EXCEPTION 'Check your title and article length.'; END IF;
  IF jsonb_array_length(p_sections) NOT BETWEEN 1 AND 8 THEN RAISE EXCEPTION 'Use one to eight sections.'; END IF;
  FOR part IN SELECT value FROM jsonb_array_elements(p_sections) LOOP
    IF jsonb_typeof(part->'text') IS DISTINCT FROM 'string' OR length(part->>'text')>4000
      OR part->>'text' !~ '[^[:space:]]' OR (part-'text'-'fen')<>'{}'::jsonb
      OR (part ? 'fen' AND (jsonb_typeof(part->'fen') IS DISTINCT FROM 'string'
        OR part->>'fen' !~ '^([prnbqkPRNBQK1-8]{1,8}/){7}[prnbqkPRNBQK1-8]{1,8} [wb] (-|[KQkq]{1,4}) (-|[a-h][36]) [0-9]{1,10} [0-9]{1,10}$'))
      THEN RAISE EXCEPTION 'Check the section text and diagram.'; END IF;
  END LOOP;
  PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,101));
  IF (SELECT count(*) FROM public.blog_posts WHERE author=uid AND published>now()-interval '1 hour')>=5
    THEN RAISE EXCEPTION 'You can publish five articles per hour.'; END IF;
  INSERT INTO public.blog_posts(author,title,sections) VALUES(uid,btrim(p_title),p_sections) RETURNING id INTO result;
  RETURN result;
END $$;

CREATE FUNCTION public.blog_remove(p_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  UPDATE public.blog_posts SET hidden_at=now(),hidden_by=auth.uid()
  WHERE id=p_id AND hidden_at IS NULL AND (author=auth.uid() OR
    EXISTS(SELECT FROM public.platform_moderators WHERE user_id=auth.uid()));
  IF NOT FOUND THEN RAISE EXCEPTION 'Post unavailable or permission denied.'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.blog_read(uuid,integer),public.blog_publish(text,jsonb),public.blog_remove(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.blog_read(uuid,integer) TO anon,authenticated;
GRANT EXECUTE ON FUNCTION public.blog_publish(text,jsonb),public.blog_remove(uuid) TO authenticated;
COMMIT;

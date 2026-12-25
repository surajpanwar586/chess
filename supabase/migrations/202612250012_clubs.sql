-- S65_02_Clubs
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE public.clubs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 3 AND 60 AND name ~ '[^[:space:]]'),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 500),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX clubs_name_key ON public.clubs(lower(name));
CREATE INDEX clubs_owner_idx ON public.clubs(owner_id);

CREATE TABLE public.club_members (
  club_id uuid REFERENCES public.clubs(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (club_id,user_id)
);
CREATE INDEX club_members_user_idx ON public.club_members(user_id);

CREATE TABLE public.club_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id uuid NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1500 AND body ~ '[^[:space:]]'),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX club_posts_recent ON public.club_posts(club_id,created_at DESC,id);
CREATE INDEX club_posts_author_idx ON public.club_posts(author_id);

ALTER TABLE public.clubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_posts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.clubs, public.club_members, public.club_posts
  FROM PUBLIC, anon, authenticated;

-- Signed-in directory. Only aggregate counts and the caller's own role are visible.
CREATE FUNCTION public.club_directory(p_query text DEFAULT '')
RETURNS TABLE(id uuid,name text,description text,member_count bigint,role_name text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT c.id,c.name,c.description,
    (SELECT count(*) FROM public.club_members m WHERE m.club_id=c.id),
    CASE WHEN c.owner_id=auth.uid() THEN 'owner'
      WHEN mine.user_id IS NOT NULL THEN 'member' ELSE 'visitor' END
  FROM public.clubs c
  LEFT JOIN public.club_members mine ON mine.club_id=c.id AND mine.user_id=auth.uid()
  WHERE auth.uid() IS NOT NULL
    AND strpos(lower(c.name),lower(btrim(coalesce(p_query,''))))>0
  ORDER BY (mine.user_id IS NOT NULL) DESC,c.created_at DESC,c.id
  LIMIT 50;
$$;

CREATE FUNCTION public.club_room(p_club uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'id',c.id,'name',c.name,'description',c.description,'owner_id',c.owner_id,
    'members',(SELECT jsonb_agg(jsonb_build_object(
      'id',m.user_id,'name',coalesce(nullif(btrim(p.display_name),''),p.username,'Player'),
      'username',p.username) ORDER BY (m.user_id=c.owner_id) DESC,m.joined_at,m.user_id)
      FROM public.club_members m JOIN public.profiles p ON p.id=m.user_id
      WHERE m.club_id=c.id),
    'posts',coalesce((SELECT jsonb_agg(x ORDER BY x.created_at DESC,x.id) FROM (
      SELECT t.id,t.author_id,t.body,t.created_at,
        coalesce(nullif(btrim(p.display_name),''),p.username,'Player') AS author_name
      FROM public.club_posts t JOIN public.profiles p ON p.id=t.author_id
      WHERE t.club_id=c.id ORDER BY t.created_at DESC,t.id LIMIT 50
    ) x),'[]'::jsonb))
  FROM public.clubs c JOIN public.club_members mine ON mine.club_id=c.id
  WHERE c.id=p_club AND mine.user_id=auth.uid();
$$;

CREATE FUNCTION public.club_action(
  p_action text, p_club uuid DEFAULT NULL, p_text text DEFAULT '',
  p_description text DEFAULT '', p_target uuid DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  me uuid := auth.uid();
  owner_user uuid;
  cid uuid := p_club;
  content text := btrim(coalesce(p_text,''));
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
  IF p_action='create' THEN
    content := btrim(regexp_replace(content,'[[:space:]]+',' ','g'));
    IF char_length(content) NOT BETWEEN 3 AND 60 THEN RAISE EXCEPTION 'Use 3 to 60 characters for the club name'; END IF;
    INSERT INTO public.clubs(owner_id,name,description)
      VALUES(me,content,btrim(coalesce(p_description,''))) RETURNING id INTO cid;
    INSERT INTO public.club_members(club_id,user_id) VALUES(cid,me);
    RETURN cid;
  END IF;

  SELECT owner_id INTO owner_user FROM public.clubs WHERE id=cid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Club unavailable'; END IF;
  IF p_action='join' THEN
    INSERT INTO public.club_members(club_id,user_id) VALUES(cid,me) ON CONFLICT DO NOTHING;
    RETURN cid;
  END IF;
  IF NOT EXISTS(SELECT FROM public.club_members WHERE club_id=cid AND user_id=me)
    THEN RAISE EXCEPTION 'Membership required'; END IF;

  CASE p_action
    WHEN 'leave' THEN
      IF me=owner_user THEN RAISE EXCEPTION 'The owner cannot leave the club'; END IF;
      DELETE FROM public.club_members WHERE club_id=cid AND user_id=me;
    WHEN 'post' THEN
      INSERT INTO public.club_posts(club_id,author_id,body) VALUES(cid,me,content);
    WHEN 'delete_post' THEN
      DELETE FROM public.club_posts WHERE club_id=cid AND id=p_target
        AND (author_id=me OR owner_user=me);
      IF NOT FOUND THEN RAISE EXCEPTION 'Post unavailable'; END IF;
    WHEN 'remove_member' THEN
      IF me<>owner_user OR p_target=owner_user THEN RAISE EXCEPTION 'Removal denied'; END IF;
      DELETE FROM public.club_members WHERE club_id=cid AND user_id=p_target;
    ELSE RAISE EXCEPTION 'Unknown club action';
  END CASE;
  RETURN cid;
END;
$$;

REVOKE ALL ON FUNCTION public.club_directory(text), public.club_room(uuid),
  public.club_action(text,uuid,text,text,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.club_directory(text), public.club_room(uuid),
  public.club_action(text,uuid,text,text,uuid) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;

SELECT (SELECT count(*) FROM public.clubs) AS total_clubs,
  (SELECT count(*) FROM pg_class WHERE oid IN ('public.clubs'::regclass,
    'public.club_members'::regclass,'public.club_posts'::regclass) AND relrowsecurity) AS rls_tables,
  has_function_privilege('authenticated','public.club_action(text,uuid,text,text,uuid)','EXECUTE') AS player_can_act,
  has_function_privilege('anon','public.club_directory(text)','EXECUTE') AS guest_search,
  has_table_privilege('authenticated','public.club_posts','SELECT') AS direct_read,
  has_table_privilege('authenticated','public.club_members','INSERT') AS direct_insert;

-- S61_01_Friend_Challenges
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE public.friend_challenges (
  friendship_id uuid PRIMARY KEY REFERENCES public.friendships(id) ON DELETE CASCADE,
  id uuid UNIQUE NOT NULL DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  time_control text NOT NULL CHECK (time_control IN
    ('1+0','2+1','3+0','3+2','5+0','10+0','15+10','30+0')),
  expires_at timestamptz NOT NULL DEFAULT (clock_timestamp() + interval '2 minutes'),
  game_id uuid UNIQUE REFERENCES public.games(id) ON DELETE CASCADE
);
ALTER TABLE public.friend_challenges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.friend_challenges FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.list_friend_challenges()
RETURNS TABLE (challenge_id uuid, friendship_id uuid, player_name text,
  outgoing boolean, time_control text, seconds_left integer, game_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT c.id, f.id,
    coalesce(nullif(btrim(p.display_name),''), nullif(btrim(p.username),''),
      'Player ' || left(p.id::text,6)),
    c.sender_id = auth.uid(), c.time_control,
    greatest(0,ceil(extract(epoch FROM c.expires_at - statement_timestamp()))::integer),
    c.game_id
  FROM public.friendships f
  JOIN public.friend_challenges c ON c.friendship_id = f.id
  JOIN public.profiles p ON p.id = CASE WHEN f.requester_id = auth.uid()
    THEN f.recipient_id ELSE f.requester_id END
  LEFT JOIN public.games g ON g.id = c.game_id
  WHERE f.accepted_at IS NOT NULL AND auth.uid() IN (f.requester_id,f.recipient_id)
    AND ((c.game_id IS NULL AND c.expires_at > statement_timestamp()) OR g.status = 'active')
  ORDER BY c.expires_at DESC;
$$;

-- Send uses a friendship ID. All responses require the specific challenge ID.
CREATE FUNCTION public.friend_challenge_action(p_action text,p_id uuid,p_control text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  me uuid := auth.uid();
  pair public.friendships%ROWTYPE;
  offer public.friend_challenges%ROWTYPE;
  new_game uuid;
BEGIN
  IF me IS NULL OR p_id IS NULL OR p_action IS NULL OR
    p_action NOT IN ('send','cancel','accept','decline') THEN
    RAISE EXCEPTION 'Invalid challenge request';
  END IF;

  -- Serialize all operations for the pair, including concurrent unfriending.
  SELECT * INTO pair FROM public.friendships f
    WHERE f.id = CASE WHEN p_action = 'send' THEN p_id ELSE
      (SELECT c.friendship_id FROM public.friend_challenges c WHERE c.id=p_id) END
      AND f.accepted_at IS NOT NULL AND me IN (f.requester_id,f.recipient_id)
    FOR UPDATE;
  IF NOT FOUND THEN RETURN '{"status":"unavailable"}'::jsonb; END IF;

  SELECT * INTO offer FROM public.friend_challenges WHERE friendship_id=pair.id FOR UPDATE;
  IF p_action='send' THEN
    IF offer.game_id IS NOT NULL AND EXISTS (
      SELECT FROM public.games WHERE id=offer.game_id AND status='active'
    ) THEN
      RETURN jsonb_build_object('status','active','gameId',offer.game_id);
    END IF;
    IF offer.game_id IS NULL AND offer.expires_at > clock_timestamp() THEN
      RETURN '{"status":"pending"}'::jsonb;
    END IF;
    DELETE FROM public.friend_challenges WHERE friendship_id=pair.id;
    INSERT INTO public.friend_challenges(friendship_id,sender_id,time_control)
      VALUES(pair.id,me,p_control) RETURNING * INTO offer;
    RETURN jsonb_build_object('status','sent','challengeId',offer.id);
  END IF;

  IF offer.id IS DISTINCT FROM p_id OR
    (p_action='cancel') IS DISTINCT FROM (offer.sender_id=me) THEN
    RETURN '{"status":"unavailable"}'::jsonb;
  END IF;
  IF offer.game_id IS NOT NULL THEN
    IF p_action='accept' AND EXISTS (
      SELECT FROM public.games WHERE id=offer.game_id AND status='active'
    ) THEN RETURN jsonb_build_object('status','active','gameId',offer.game_id); END IF;
    RETURN '{"status":"unavailable"}'::jsonb;
  END IF;
  IF offer.expires_at <= clock_timestamp() THEN
    DELETE FROM public.friend_challenges WHERE id=p_id;
    RETURN '{"status":"expired"}'::jsonb;
  END IF;
  IF p_action IN ('decline','cancel') THEN
    DELETE FROM public.friend_challenges WHERE id=p_id;
    RETURN '{"status":"closed"}'::jsonb;
  END IF;

  INSERT INTO public.games(white_id,black_id,status,initial_time_seconds,increment_seconds,rated,clock_enabled)
    VALUES(offer.sender_id,me,'active',split_part(offer.time_control,'+',1)::integer*60,
      split_part(offer.time_control,'+',2)::integer,false,true)
    RETURNING id INTO new_game;
  UPDATE public.friend_challenges SET game_id=new_game WHERE id=p_id;
  RETURN jsonb_build_object('status','active','gameId',new_game);
END;
$$;

REVOKE ALL ON FUNCTION public.list_friend_challenges(), public.friend_challenge_action(text,uuid,text)
  FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.list_friend_challenges(), public.friend_challenge_action(text,uuid,text)
  TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;

SELECT (SELECT count(*) FROM public.friendships WHERE accepted_at IS NOT NULL) AS accepted_friendships,
  (SELECT count(*) FROM public.friend_challenges) AS challenges,
  has_function_privilege('authenticated','public.friend_challenge_action(text,uuid,text)','EXECUTE') AS player_can_challenge,
  has_function_privilege('anon','public.friend_challenge_action(text,uuid,text)','EXECUTE') AS guest_can_challenge,
  has_table_privilege('authenticated','public.friend_challenges','INSERT') AS direct_insert;

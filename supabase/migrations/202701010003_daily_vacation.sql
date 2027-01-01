-- S95. The existing timeout worker always sees the effective deadline.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE SCHEMA chess_vacation;
REVOKE ALL ON SCHEMA chess_vacation FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA chess_vacation TO authenticated;
CREATE TABLE chess_vacation.bookings (
  player uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  booked_year integer NOT NULL,
  used integer NOT NULL CHECK (used BETWEEN 1 AND 7),
  started timestamptz NOT NULL,
  resumes timestamptz NOT NULL
);
ALTER TABLE chess_vacation.bookings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON chess_vacation.bookings FROM PUBLIC,anon,authenticated;
ALTER TABLE public.games ADD COLUMN daily_paused_until timestamptz;

-- Fires after games_set_daily_clock, which validates expiry and sets the base deadline.
CREATE FUNCTION chess_vacation.adjust_clock() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid; booking chess_vacation.bookings%ROWTYPE;
BEGIN
  NEW.daily_paused_until := NULL;
  IF NEW.status <> 'active' THEN RETURN NEW; END IF;
  actor := CASE WHEN NEW.move_number%2=0 THEN NEW.white_id ELSE NEW.black_id END;
  IF TG_OP='UPDATE' AND OLD.status='active' AND OLD.move_number=NEW.move_number THEN
    NEW.daily_paused_until := OLD.daily_paused_until;
    SELECT * INTO booking FROM chess_vacation.bookings WHERE player=actor;
    IF FOUND AND booking.resumes > clock_timestamp()
       AND booking.resumes IS DISTINCT FROM OLD.daily_paused_until THEN
      NEW.move_deadline := OLD.move_deadline + (booking.resumes-booking.started);
      NEW.daily_paused_until := booking.resumes;
    END IF;
  ELSE
    -- Serialize a new turn with a concurrent booking for that same player.
    PERFORM pg_advisory_xact_lock_shared(hashtextextended(actor::text,95));
    SELECT * INTO booking FROM chess_vacation.bookings WHERE player=actor;
    IF FOUND AND booking.resumes > clock_timestamp() THEN
      NEW.move_deadline := booking.resumes + NEW.daily_days * interval '24 hours';
      NEW.daily_paused_until := booking.resumes;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER games_set_vacation BEFORE INSERT OR UPDATE ON public.games
FOR EACH ROW WHEN (NEW.daily_days IS NOT NULL) EXECUTE FUNCTION chess_vacation.adjust_clock();

CREATE FUNCTION chess_vacation.manage(days integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid := auth.uid(); stamp timestamptz; yr integer; spent integer;
  booking chess_vacation.bookings%ROWTYPE;
BEGIN
  IF actor IS NULL OR coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'is_anonymous','false')='true'
     OR NOT EXISTS (SELECT FROM public.profiles WHERE id=actor) THEN
    RAISE EXCEPTION 'Sign in with your account';
  END IF;
  IF days IS NULL OR days NOT BETWEEN 0 AND 7 THEN RAISE EXCEPTION 'Invalid vacation length'; END IF;
  IF days>0 THEN PERFORM pg_advisory_xact_lock(hashtextextended(actor::text,95)); END IF;
  stamp := clock_timestamp();
  yr := extract(year FROM stamp AT TIME ZONE 'UTC');
  SELECT * INTO booking FROM chess_vacation.bookings WHERE player=actor;
  spent := CASE WHEN booking.booked_year=yr THEN booking.used ELSE 0 END;
  IF days>0 THEN
    IF booking.resumes>stamp THEN RAISE EXCEPTION 'Vacation already active'; END IF;
    IF spent+days>7 THEN RAISE EXCEPTION 'Not enough vacation days'; END IF;
    spent := spent+days;
    INSERT INTO chess_vacation.bookings VALUES(actor,yr,spent,stamp,stamp+days*interval '24 hours')
      ON CONFLICT(player) DO UPDATE SET booked_year=yr, used=spent, started=stamp, resumes=excluded.resumes
      RETURNING * INTO booking;
    UPDATE public.games SET daily_paused_until=booking.resumes
      WHERE daily_days IS NOT NULL AND status='active' AND move_deadline>stamp
        AND ((move_number%2=0 AND white_id=actor) OR (move_number%2=1 AND black_id=actor));
  END IF;
  RETURN jsonb_build_object('remaining',7-spent,'until',CASE WHEN booking.resumes>stamp THEN booking.resumes END);
END;
$$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA chess_vacation FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION chess_vacation.manage(integer) TO authenticated;
CREATE FUNCTION public.daily_vacation(p_days integer DEFAULT 0) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT chess_vacation.manage(p_days); $$;
REVOKE ALL ON FUNCTION public.daily_vacation(integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.daily_vacation(integer) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;

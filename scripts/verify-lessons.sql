-- S56_03_Verify_Lesson_Access
-- Run as postgres in SQL Editor. All test data and temporary membership roll back.
BEGIN;
DO $test$
DECLARE
  uid_test uuid;
  cid uuid;
  lid uuid;
BEGIN
  SELECT id INTO uid_test FROM auth.users u
    WHERE NOT EXISTS (SELECT 1 FROM public.lesson_admins a WHERE a.user_id = u.id)
    LIMIT 1;
  IF uid_test IS NULL THEN RAISE EXCEPTION 'Need one non-admin test account'; END IF;
  PERFORM set_config('request.jwt.claim.sub', uid_test::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub',uid_test,'role','authenticated')::text, true);
  INSERT INTO public.lesson_admins(user_id) VALUES (uid_test);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.courses(title) VALUES ('Access test') RETURNING id INTO cid;
  INSERT INTO public.lessons(course_id,title) VALUES (cid,'Draft') RETURNING id INTO lid;
  UPDATE public.lessons SET title = 'Edited' WHERE id = lid;
  IF NOT FOUND THEN RAISE EXCEPTION 'Admin edit failed'; END IF;
  UPDATE public.courses SET published = true WHERE id = cid;
  IF NOT FOUND THEN RAISE EXCEPTION 'Admin course edit failed'; END IF;
  RESET ROLE;
  DELETE FROM public.lesson_admins WHERE user_id = uid_test;
  SET LOCAL ROLE authenticated;
  IF EXISTS (SELECT FROM public.lessons WHERE id = lid) THEN
    RAISE EXCEPTION 'Draft visible';
  END IF;
  BEGIN
    INSERT INTO public.lesson_admins(user_id) VALUES (uid_test);
    RAISE EXCEPTION 'Self-promotion succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO public.courses(title) VALUES ('Forbidden');
    RAISE EXCEPTION 'Course insert succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO public.lessons(course_id,title) VALUES (cid,'Forbidden');
    RAISE EXCEPTION 'Lesson insert succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;
  UPDATE public.lessons SET published=true, body='Play e4',
    fen='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', answer_uci='e2e4'
    WHERE id=lid;
  SET LOCAL ROLE authenticated;
  IF NOT EXISTS (SELECT FROM public.lessons WHERE id=lid) THEN
    RAISE EXCEPTION 'Published lesson unavailable';
  END IF;
  UPDATE public.lessons SET title='Forbidden' WHERE id=lid;
  IF FOUND THEN RAISE EXCEPTION 'Player edited lesson'; END IF;
  UPDATE public.courses SET title='Forbidden' WHERE id=cid;
  IF FOUND THEN RAISE EXCEPTION 'Player edited course'; END IF;
  RESET ROLE;
  SET LOCAL ROLE anon;
  IF NOT EXISTS (SELECT FROM public.lessons WHERE id=lid) OR
     has_table_privilege(current_user,'public.lessons','UPDATE') OR
     has_table_privilege(current_user,'public.courses','INSERT') THEN
    RAISE EXCEPTION 'Guest access incorrect';
  END IF;
  RESET ROLE;
  UPDATE public.courses SET published=false WHERE id=cid;
  SET LOCAL ROLE anon;
  IF EXISTS (SELECT FROM public.lessons WHERE id=lid) THEN
    RAISE EXCEPTION 'Unpublished course leaked its lesson';
  END IF;
  RESET ROLE;
END;
$test$;
ROLLBACK;
SELECT 'PASSED' AS lesson_access, 'Rolled back' AS test_changes;

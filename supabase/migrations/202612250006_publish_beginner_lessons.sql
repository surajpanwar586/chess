-- S58_02_Publish_Beginner_Lessons
BEGIN;
DO $publish$
DECLARE
  openings constant uuid := 'd136ef51-80e6-49b4-a852-58a100000000';
  endings constant uuid := 'd136ef51-80e6-49b4-a852-58a100000001';
  affected integer;
BEGIN
  LOCK TABLE public.courses, public.lessons IN SHARE ROW EXCLUSIVE MODE;
  IF EXISTS (
    SELECT 1 FROM public.lessons
    WHERE course_id IN (openings, endings) AND published
      AND id NOT BETWEEN 'd136ef51-80e6-49b4-a852-58a100000010'::uuid
                     AND 'd136ef51-80e6-49b4-a852-58a100000019'::uuid
  ) THEN
    RAISE EXCEPTION 'Unexpected published lesson in these courses. Review before publishing.';
  END IF;

  UPDATE public.lessons AS l SET published = true
  FROM (VALUES
    ('d136ef51-80e6-49b4-a852-58a100000010'::uuid, openings, 'Italian Game'),
    ('d136ef51-80e6-49b4-a852-58a100000011'::uuid, openings, 'Sicilian Defense'),
    ('d136ef51-80e6-49b4-a852-58a100000012'::uuid, openings, 'French Defense'),
    ('d136ef51-80e6-49b4-a852-58a100000013'::uuid, openings, 'Queen''s Gambit'),
    ('d136ef51-80e6-49b4-a852-58a100000014'::uuid, openings, 'English Opening'),
    ('d136ef51-80e6-49b4-a852-58a100000015'::uuid, endings, 'Activate the king'),
    ('d136ef51-80e6-49b4-a852-58a100000016'::uuid, endings, 'Take the opposition'),
    ('d136ef51-80e6-49b4-a852-58a100000017'::uuid, endings, 'Support a passed pawn'),
    ('d136ef51-80e6-49b4-a852-58a100000018'::uuid, endings, 'Promote with check'),
    ('d136ef51-80e6-49b4-a852-58a100000019'::uuid, endings, 'Queen and king mate')
  ) AS expected(id, course_id, title)
  WHERE l.id = expected.id AND l.course_id = expected.course_id
    AND l.title = expected.title;
  GET DIAGNOSTICS affected = ROW_COUNT;
  IF affected <> 10 THEN
    RAISE EXCEPTION 'Expected 10 matching lessons, found %. No changes saved.', affected;
  END IF;

  UPDATE public.courses SET published = true
  WHERE (id = openings AND title = 'Opening types')
     OR (id = endings AND title = 'Endgame strategy');
  GET DIAGNOSTICS affected = ROW_COUNT;
  IF affected <> 2 THEN
    RAISE EXCEPTION 'Expected both courses. No changes saved.';
  END IF;
END;
$publish$;
COMMIT;

SELECT c.title AS course, count(*) AS published_lessons
FROM public.courses c JOIN public.lessons l ON l.course_id = c.id
WHERE c.published AND l.published
GROUP BY c.id ORDER BY c.sort_order, c.id;

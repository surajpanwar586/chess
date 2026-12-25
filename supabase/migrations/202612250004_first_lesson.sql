-- S57_01_First_Interactive_Lesson
BEGIN;
INSERT INTO public.courses (id, title, description, sort_order, published)
VALUES ('f4b66bd3-ab1b-45ac-b2c4-23341adc8121', 'Checkmate basics',
  'Learn to spot a trapped king.', 10, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.lessons
  (id, course_id, title, body, fen, answer_uci, hints, sort_order, published)
VALUES (
  '94b68d54-9c5b-4591-b48d-90ca0b479d95',
  'f4b66bd3-ab1b-45ac-b2c4-23341adc8121',
  'Back-rank mate',
  'Black''s own pawns block the king''s escape. A rook can attack every square along an open row. Can you checkmate Black in one move?',
  '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1',
  'a1a8',
  ARRAY['Look at the rook on a1. It can move straight up the board.',
        'Move the rook to the eighth rank so it attacks the king and both escape squares.'],
  10, true
) ON CONFLICT (id) DO NOTHING;
COMMIT;

SELECT c.title AS course, l.title AS lesson, c.published AND l.published AS visible
FROM public.courses c JOIN public.lessons l ON l.course_id = c.id
WHERE l.id = '94b68d54-9c5b-4591-b48d-90ca0b479d95';

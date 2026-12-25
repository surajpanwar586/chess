-- S58_01_Draft_Beginner_Lessons
BEGIN;
INSERT INTO public.courses (id,title,sort_order,published) VALUES ('d136ef51-80e6-49b4-a852-58a100000000','Opening types',20,false) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.courses (id,title,sort_order,published) VALUES ('d136ef51-80e6-49b4-a852-58a100000001','Endgame strategy',30,false) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.lessons (id,course_id,title,body,fen,answer_uci,hints,sort_order,published)
VALUES ('d136ef51-80e6-49b4-a852-58a100000010', 'd136ef51-80e6-49b4-a852-58a100000000', 'Italian Game',
  'Open games start with 1.e4 e5. Both sides have developed a knight. Start the Italian Game by developing a bishop so it attacks f7, the pawn guarded only by the black king.',
  'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', 'f1c4',
  ARRAY['The bishop on f1 has a clear diagonal.', 'From c4 the bishop looks directly at f7.'], 1, false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.lessons (id,course_id,title,body,fen,answer_uci,hints,sort_order,published)
VALUES ('d136ef51-80e6-49b4-a852-58a100000011', 'd136ef51-80e6-49b4-a852-58a100000000', 'Sicilian Defense',
  'In a semi-open game Black answers 1.e4 with something other than e5. Play the Sicilian Defense by using a wing pawn to challenge d4. This keeps both central pawns available.',
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', 'c7c5',
  ARRAY['Which black pawn beside the center can attack d4?', 'Move the c-pawn two squares.'], 2, false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.lessons (id,course_id,title,body,fen,answer_uci,hints,sort_order,published)
VALUES ('d136ef51-80e6-49b4-a852-58a100000012', 'd136ef51-80e6-49b4-a852-58a100000000', 'French Defense',
  'The French Defense is another semi-open reply to 1.e4. Prepare to challenge the white center with ...d5 by moving the e-pawn one square. It will protect the pawn on d5.',
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', 'e7e6',
  ARRAY['Black is playing toward rank 1.', 'Move the pawn from e7 to e6.'], 3, false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.lessons (id,course_id,title,body,fen,answer_uci,hints,sort_order,published)
VALUES ('d136ef51-80e6-49b4-a852-58a100000013', 'd136ef51-80e6-49b4-a852-58a100000000', 'Queen''s Gambit',
  'Closed games begin with 1.d4 d5. Offer a wing pawn to draw the black d-pawn away from the center. If Black takes, White may get more room to play e4.',
  'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 2', 'c2c4',
  ARRAY['Find a pawn next to the d-pawn that can attack d5.', 'Push the c-pawn two squares to c4.'], 4, false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.lessons (id,course_id,title,body,fen,answer_uci,hints,sort_order,published)
VALUES ('d136ef51-80e6-49b4-a852-58a100000014', 'd136ef51-80e6-49b4-a852-58a100000000', 'English Opening',
  'Flank openings use pieces or pawns from the sides to influence the center. Start the English Opening by controlling d5 with a pawn while keeping both central pawns at home.',
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'c2c4',
  ARRAY['White can attack d5 from c4 or e4. Leave the e-pawn at home.', 'Start with the pawn on c2.'], 5, false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.lessons (id,course_id,title,body,fen,answer_uci,hints,sort_order,published)
VALUES ('d136ef51-80e6-49b4-a852-58a100000015', 'd136ef51-80e6-49b4-a852-58a100000001', 'Activate the king',
  'With the queens gone, the king can often fight for the center. Remove the undefended black pawn before it advances. Your king will then be free to help your own pawn.',
  '8/7k/8/3p4/3K4/8/6P1/8 w - - 0 1', 'd4d5',
  ARRAY['The black king on h7 is too far away to defend d5.', 'Capture with the king on d4.'], 1, false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.lessons (id,course_id,title,body,fen,answer_uci,hints,sort_order,published)
VALUES ('d136ef51-80e6-49b4-a852-58a100000016', 'd136ef51-80e6-49b4-a852-58a100000001', 'Take the opposition',
  'Kings cannot stand next to each other. Take direct opposition by facing the black king on the same file with one empty square between the kings. Black will have to move a king or spend a pawn move.',
  '8/p7/4k3/8/3K4/8/P7/8 w - - 0 1', 'd4e4',
  ARRAY['The black king stands on the e-file.', 'Leave e5 empty and move your king to e4.'], 2, false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.lessons (id,course_id,title,body,fen,answer_uci,hints,sort_order,published)
VALUES ('d136ef51-80e6-49b4-a852-58a100000017', 'd136ef51-80e6-49b4-a852-58a100000001', 'Support a passed pawn',
  'A passed pawn has no opposing pawn ahead on its file or a neighboring file. Place the rook behind your passed pawn so it keeps protecting the pawn as it advances.',
  '7k/8/2P5/8/8/8/7K/R7 w - - 0 1', 'a1c1',
  ARRAY['The pawn on c6 moves toward c8.', 'Slide the rook along rank 1 to the c-file.'], 3, false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.lessons (id,course_id,title,body,fen,answer_uci,hints,sort_order,published)
VALUES ('d136ef51-80e6-49b4-a852-58a100000018', 'd136ef51-80e6-49b4-a852-58a100000001', 'Promote with check',
  'A pawn that reaches the last rank becomes a new piece. Promote to the most powerful piece and give check along the diagonal to f6.',
  '8/3P4/5k2/8/8/8/8/2K5 w - - 0 1', 'd7d8q',
  ARRAY['Move your pawn to d8.', 'Choose a queen from the promotion options.'], 4, false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.lessons (id,course_id,title,body,fen,answer_uci,hints,sort_order,published)
VALUES ('d136ef51-80e6-49b4-a852-58a100000019', 'd136ef51-80e6-49b4-a852-58a100000001', 'Queen and king mate',
  'The black king is trapped in the corner. Deliver checkmate in one move. Keep your queen close enough to your king that Black cannot capture it.',
  '7k/8/5KQ1/8/8/8/8/8 w - - 0 1', 'g6g7',
  ARRAY['Your king protects g7.', 'Place the queen diagonally next to the black king on g7.'], 5, false)
ON CONFLICT (id) DO NOTHING;

COMMIT;
SELECT c.title AS course, count(*) AS drafts FROM public.courses c
JOIN public.lessons l ON l.course_id=c.id
WHERE c.id IN ('d136ef51-80e6-49b4-a852-58a100000000','d136ef51-80e6-49b4-a852-58a100000001')
AND NOT c.published AND NOT l.published GROUP BY c.title ORDER BY c.title;

-- S56_02_Lesson_System
BEGIN;

-- Only the database owner provisions lesson admins, using verified auth user IDs.
CREATE TABLE public.lesson_admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  granted_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 150),
  description text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 150),
  body text NOT NULL DEFAULT '',
  fen text,
  answer_uci text CHECK (answer_uci ~ '^[a-h][1-8][a-h][1-8][qrbn]?$'),
  hints text[] NOT NULL DEFAULT '{}',
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT published OR (btrim(body) <> '' AND
    nullif(btrim(fen), '') IS NOT NULL AND answer_uci IS NOT NULL))
);

CREATE INDEX lessons_course_order_idx ON public.lessons(course_id, sort_order, id);

ALTER TABLE public.lesson_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.lesson_admins, public.courses, public.lessons
  FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT ON public.lesson_admins TO authenticated;
CREATE POLICY lesson_admin_self ON public.lesson_admins
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

GRANT SELECT ON public.courses, public.lessons TO anon, authenticated;
GRANT INSERT, UPDATE ON public.courses, public.lessons TO authenticated;

CREATE POLICY published_courses ON public.courses
  FOR SELECT TO anon, authenticated USING (published);

CREATE POLICY published_lessons ON public.lessons
  FOR SELECT TO anon, authenticated USING (
    published AND EXISTS (
      SELECT 1 FROM public.courses c WHERE c.id = course_id AND c.published
    )
  );

-- No DELETE grant. Membership is checked by Postgres for every write.
CREATE POLICY course_editors ON public.courses
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.lesson_admins WHERE user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.lesson_admins WHERE user_id = (SELECT auth.uid())));

CREATE POLICY lesson_editors ON public.lessons
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.lesson_admins WHERE user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.lesson_admins WHERE user_id = (SELECT auth.uid())));

COMMIT;

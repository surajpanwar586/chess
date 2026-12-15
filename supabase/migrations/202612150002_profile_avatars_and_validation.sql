-- Session 24: Profile Page and Avatar
-- Avatar storage configuration, security policies
-- and profile validation constraints.

BEGIN;

-- =============================================
-- 1. CREATE AVATAR STORAGE BUCKET
-- =============================================

INSERT INTO storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
)
VALUES (
    'avatars',
    'avatars',
    true,
    2097152,
    ARRAY[
        'image/jpeg',
        'image/png',
        'image/webp'
    ]
)
ON CONFLICT (id) DO UPDATE SET
    public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;


-- =============================================
-- 2. AVATAR UPLOAD POLICY
-- =============================================

CREATE POLICY "Users can upload own avatars"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] =
        (SELECT auth.uid())::text
);


-- =============================================
-- 3. AVATAR SELECT POLICY
-- =============================================

CREATE POLICY "Users can read own avatar records"
ON storage.objects
FOR SELECT
TO authenticated
USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] =
        (SELECT auth.uid())::text
);


-- =============================================
-- 4. AVATAR UPDATE POLICY
-- =============================================

CREATE POLICY "Users can update own avatars"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] =
        (SELECT auth.uid())::text
)
WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] =
        (SELECT auth.uid())::text
);


-- =============================================
-- 5. AVATAR DELETE POLICY
-- =============================================

CREATE POLICY "Users can delete own avatars"
ON storage.objects
FOR DELETE
TO authenticated
USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] =
        (SELECT auth.uid())::text
);


-- =============================================
-- 6. USERNAME VALIDATION
-- =============================================

ALTER TABLE public.profiles
ADD CONSTRAINT profiles_username_format_check
CHECK (
    username IS NULL
    OR username ~ '^[a-z0-9_]{3,30}$'
);


-- =============================================
-- 7. DISPLAY NAME VALIDATION
-- =============================================

ALTER TABLE public.profiles
ADD CONSTRAINT profiles_display_name_length_check
CHECK (
    char_length(display_name) <= 50
);


-- =============================================
-- 8. COUNTRY VALIDATION
-- =============================================

ALTER TABLE public.profiles
ADD CONSTRAINT profiles_country_length_check
CHECK (
    char_length(country) <= 60
);


-- =============================================
-- 9. BIOGRAPHY VALIDATION
-- =============================================

ALTER TABLE public.profiles
ADD CONSTRAINT profiles_bio_length_check
CHECK (
    char_length(bio) <= 500
);


COMMIT;

-- End of Session 24 migration.
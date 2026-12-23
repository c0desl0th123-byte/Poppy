-- Imported passages are private to the users who imported them. Only curated
-- passages form the shared library that every user sees in Stories.

-- Chinese import links. Hibernate used to create this table on startup, so make
-- sure it exists before the queries below reference it.
CREATE TABLE IF NOT EXISTS public.user_passage
(
    user_id integer NOT NULL,
    passage_id integer NOT NULL,
    CONSTRAINT user_passage_link_pkey PRIMARY KEY (user_id, passage_id)
);

ALTER TABLE public.chinese_passage ADD COLUMN IF NOT EXISTS curated boolean NOT NULL DEFAULT false;
ALTER TABLE public.japanese_passage ADD COLUMN IF NOT EXISTS curated boolean NOT NULL DEFAULT false;
ALTER TABLE public.korean_passage ADD COLUMN IF NOT EXISTS curated boolean NOT NULL DEFAULT false;

-- Existing passages that no user imported are the seeded library.
UPDATE public.chinese_passage p
SET curated = true
WHERE NOT EXISTS (SELECT 1 FROM public.user_passage u WHERE u.passage_id = p.id)
  AND NOT EXISTS (SELECT 1 FROM public.user_chinese_passage u WHERE u.passage_id = p.id);

UPDATE public.japanese_passage p
SET curated = true
WHERE NOT EXISTS (SELECT 1 FROM public.user_japanese_passage u WHERE u.passage_id = p.id);

UPDATE public.korean_passage p
SET curated = true
WHERE NOT EXISTS (SELECT 1 FROM public.user_korean_passage u WHERE u.passage_id = p.id);

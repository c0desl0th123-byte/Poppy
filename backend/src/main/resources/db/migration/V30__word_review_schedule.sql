-- Spaced review (SM-2 style) for saved words. Each language keeps its own
-- progress table, so every table gets the same schedule columns.
--   review_repetitions   correct reviews in a row since the last miss
--   review_interval_days days between the last review and the next one
--   ease_factor          how quickly the interval grows (SM-2 starts at 2.5)
--   next_review_on       the learner's local date the word is next due
--   last_reviewed_at     when the word was last reviewed, if ever
-- Existing words have never been reviewed on a schedule, so they start due.

ALTER TABLE IF EXISTS public.user_word_progress_chinese
    ADD COLUMN IF NOT EXISTS review_repetitions integer NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS review_interval_days integer NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS ease_factor double precision NOT NULL DEFAULT 2.5,
    ADD COLUMN IF NOT EXISTS next_review_on date,
    ADD COLUMN IF NOT EXISTS last_reviewed_at timestamp(6) without time zone;

ALTER TABLE IF EXISTS public.user_word_progress_japanese
    ADD COLUMN IF NOT EXISTS review_repetitions integer NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS review_interval_days integer NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS ease_factor double precision NOT NULL DEFAULT 2.5,
    ADD COLUMN IF NOT EXISTS next_review_on date,
    ADD COLUMN IF NOT EXISTS last_reviewed_at timestamp(6) without time zone;

ALTER TABLE IF EXISTS public.user_word_progress_korean
    ADD COLUMN IF NOT EXISTS review_repetitions integer NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS review_interval_days integer NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS ease_factor double precision NOT NULL DEFAULT 2.5,
    ADD COLUMN IF NOT EXISTS next_review_on date,
    ADD COLUMN IF NOT EXISTS last_reviewed_at timestamp(6) without time zone;

UPDATE public.user_word_progress_chinese SET next_review_on = CURRENT_DATE WHERE next_review_on IS NULL;
UPDATE public.user_word_progress_japanese SET next_review_on = CURRENT_DATE WHERE next_review_on IS NULL;
UPDATE public.user_word_progress_korean SET next_review_on = CURRENT_DATE WHERE next_review_on IS NULL;

CREATE INDEX IF NOT EXISTS idx_user_word_progress_chinese_due
    ON public.user_word_progress_chinese (user_id, next_review_on);
CREATE INDEX IF NOT EXISTS idx_user_word_progress_japanese_due
    ON public.user_word_progress_japanese (user_id, next_review_on);
CREATE INDEX IF NOT EXISTS idx_user_word_progress_korean_due
    ON public.user_word_progress_korean (user_id, next_review_on);

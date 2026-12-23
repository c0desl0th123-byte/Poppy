-- Minutes listened per learner per day, for the daily listening goal and the
-- weekly summary. The day is the learner's local date, sent by the app.
CREATE TABLE IF NOT EXISTS public.user_listening_day
(
    user_id integer NOT NULL,
    listened_on date NOT NULL,
    seconds integer NOT NULL DEFAULT 0,
    updated_at timestamp(6) without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT user_listening_day_pkey PRIMARY KEY (user_id, listened_on),
    CONSTRAINT user_listening_day_seconds_check CHECK (seconds >= 0),
    CONSTRAINT user_listening_day_user_id_fkey FOREIGN KEY (user_id)
        REFERENCES public."user" (id) MATCH SIMPLE
        ON UPDATE NO ACTION
        ON DELETE CASCADE
);

-- When each saved word was first added, for "new words this week". Existing
-- rows stay NULL: their save date is unknown, and stamping them with today
-- would count a whole vocabulary as new this week. The default is set after
-- the column exists so only new rows get a timestamp.
ALTER TABLE IF EXISTS public.user_word_progress_chinese
    ADD COLUMN IF NOT EXISTS created_at timestamp(6) without time zone;
ALTER TABLE IF EXISTS public.user_word_progress_chinese
    ALTER COLUMN created_at SET DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE IF EXISTS public.user_word_progress_japanese
    ADD COLUMN IF NOT EXISTS created_at timestamp(6) without time zone;
ALTER TABLE IF EXISTS public.user_word_progress_japanese
    ALTER COLUMN created_at SET DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE IF EXISTS public.user_word_progress_korean
    ADD COLUMN IF NOT EXISTS created_at timestamp(6) without time zone;
ALTER TABLE IF EXISTS public.user_word_progress_korean
    ALTER COLUMN created_at SET DEFAULT CURRENT_TIMESTAMP;

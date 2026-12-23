-- Korean passages, vocabulary and likes already have tables; offer Korean as a
-- learning language too. Skip it where someone already added it by hand.
INSERT INTO public.languages (language, countryflag)
SELECT 'Korean', '🇰🇷'
WHERE NOT EXISTS (
    SELECT 1 FROM public.languages WHERE language ILIKE '%korean%'
);

-- Sign in with Apple, Google and Facebook don't always provide a name, and Apple
-- forbids asking for one again, so profiles can be created with only the
-- Firebase UID. Date of birth is optional for every sign-up method.
ALTER TABLE public."user" ALTER COLUMN email DROP NOT NULL;
ALTER TABLE public."user" ALTER COLUMN first_name DROP NOT NULL;
ALTER TABLE public."user" ALTER COLUMN last_name DROP NOT NULL;
ALTER TABLE public."user" ALTER COLUMN date_of_birth DROP NOT NULL;

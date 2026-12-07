-- The combined project + inventory role. Kept in its own migration: Postgres
-- cannot use a new enum value in the same transaction that adds it.
alter type public.role add value if not exists 'PM-INV';

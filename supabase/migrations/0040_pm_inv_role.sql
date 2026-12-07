-- A person who runs both projects and inventory. Kept in its own migration:
-- Postgres cannot use a new enum value in the same transaction that adds it.
alter type public.role add value if not exists 'PM-INV';

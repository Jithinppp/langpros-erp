-- A person who runs both projects and inventory. Kept in its own migration:
-- Postgres cannot use a new enum value in the same transaction that adds it.
--
-- Earlier drafts used PM_INV (underscore) and PRO_INV. Keep those labels valid
-- so an existing profile still resolves; 0041 normalises them to PM-INV.
alter type public.role add value if not exists 'PM-INV';
alter type public.role add value if not exists 'PM_INV';
alter type public.role add value if not exists 'PRO_INV';

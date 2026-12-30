-- Add ADMIN to the role enum. Kept in its own migration so the new enum value
-- is committed before later migrations reference it.
alter type public.role add value if not exists 'ADMIN';

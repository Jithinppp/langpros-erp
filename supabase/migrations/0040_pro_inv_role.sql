-- New role: project management + inventory in one account. Applied alone
-- first because a new enum value cannot be used in the same transaction that
-- adds it. Run 0041 after this file commits.
alter type public.role add value if not exists 'PRO_INV';

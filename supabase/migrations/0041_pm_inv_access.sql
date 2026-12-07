-- PM-INV inherits both roles through the two helpers every policy and
-- security-definer function already uses. The earlier PM_INV/PRO_INV labels
-- are accepted here and normalised below.
create or replace function public.is_inv()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
     where id = auth.uid() and role in ('INV', 'PM-INV', 'PM_INV', 'PRO_INV')
  );
$$;

create or replace function public.is_pm()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
     where id = auth.uid() and role in ('PM', 'PM-INV', 'PM_INV', 'PRO_INV')
  );
$$;

-- Move earlier draft profiles to the canonical label now that 0040 has added
-- it. Cast to text so a label that never existed does not break the update.
update public.profiles
   set role = 'PM-INV'
 where role::text in ('PM_INV', 'PRO_INV');

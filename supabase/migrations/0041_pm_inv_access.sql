-- PM-INV inherits both roles through the two helpers every policy and
-- security-definer function already uses.
create or replace function public.is_inv()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
     where id = auth.uid() and role in ('INV', 'PM-INV')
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
     where id = auth.uid() and role in ('PM', 'PM-INV')
  );
$$;

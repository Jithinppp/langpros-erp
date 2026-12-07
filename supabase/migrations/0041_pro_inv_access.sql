-- PRO_INV is the union of INV and PM: every existing inventory and project
-- policy asks is_inv()/is_pm(), so widening those two functions grants both
-- areas without touching a single policy. TECH stays TECH only; the scan RPCs
-- already allow is_inv(), so PRO_INV can move gear too.
create or replace function public.is_inv()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
     where id = auth.uid() and role in ('INV', 'PRO_INV')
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
     where id = auth.uid() and role in ('PM', 'PRO_INV')
  );
$$;

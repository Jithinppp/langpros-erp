-- ADMIN has every existing privilege: include it in all role helpers and add
-- an explicit is_admin() for admin-only tables and actions.
create or replace function public.is_inv()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
     where id = auth.uid() and role in ('INV', 'PM-INV', 'ADMIN')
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
     where id = auth.uid() and role in ('PM', 'PM-INV', 'ADMIN')
  );
$$;

create or replace function public.is_tech()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
     where id = auth.uid() and role in ('TECH', 'ADMIN')
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
     where id = auth.uid() and role = 'ADMIN'
  );
$$;

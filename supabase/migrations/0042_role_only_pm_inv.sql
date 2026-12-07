-- Remove the earlier draft labels PM_INV (underscore) and PRO_INV, leaving
-- only PM-INV. Postgres has no "drop enum value", so the type is rebuilt.
-- Run 0040 and 0041 first. The whole script is one transaction: on error it
-- rolls back and nothing changes.
begin;

-- 1. Normalise profiles on an earlier label. Cast to text so a label that
-- never existed cannot break the statement.
update public.profiles
   set role = 'PM-INV'
 where role::text in ('PM_INV', 'PRO_INV');

-- 2. Drop the column default and the two profile policies that name enum
-- literals. They are recreated below on the new type.
alter table public.profiles alter column role drop default;
drop policy if exists profiles_insert_own on public.profiles;
drop policy if exists profiles_update_own on public.profiles;

-- 3. Rebuild the enum with only the canonical labels.
alter type public.role rename to role_legacy;
create type public.role as enum ('INV', 'PM', 'PM-INV', 'TECH');

alter table public.profiles
  alter column role type public.role
  using role::text::public.role;

alter table public.profiles
  alter column role set default 'TECH'::public.role;

-- 4. Recreate the helpers and the auto-profile function on the new type.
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

create or replace function public.is_tech()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
     where id = auth.uid() and role = 'TECH'
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.email),
    'TECH'
  );
  return new;
end;
$$;

-- 5. Recreate the two profile policies on the new type.
create policy profiles_insert_own on public.profiles
  for insert with check (id = auth.uid() and role = 'TECH');
create policy profiles_update_own on public.profiles
  for update using (id = auth.uid())
  with check (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()));

-- 6. The old type has no dependants left.
drop type public.role_legacy;

commit;

-- full_name is a real display name, never a copy of the auth email. The
-- trigger no longer writes email as the fallback, existing rows that copied
-- the email are cleared so users can set their own name from Profile, and a
-- small self-service RPC keeps the update validated and role-safe.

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
    nullif(btrim(coalesce(new.raw_user_meta_data->>'full_name', '')), ''),
    'TECH'
  );
  return new;
end;
$$;

update public.profiles p
   set full_name = null
  from auth.users u
 where u.id = p.id
   and p.full_name is not null
   and lower(btrim(p.full_name)) = lower(btrim(coalesce(u.email, '')));

create or replace function public.update_my_full_name(p_full_name text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := nullif(btrim(coalesce(p_full_name, '')), '');
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  if v_name is null then
    raise exception 'Name is required';
  end if;
  if char_length(v_name) > 120 then
    raise exception 'Name is too long';
  end if;

  update public.profiles
     set full_name = v_name
   where id = auth.uid();
  if not found then
    raise exception 'Profile not found';
  end if;

  return v_name;
end;
$$;

revoke all on function public.update_my_full_name(text) from public, anon;
grant execute on function public.update_my_full_name(text) to authenticated, service_role;

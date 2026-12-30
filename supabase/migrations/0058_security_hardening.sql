-- Security hardening after the 2026-12-29 audit:
-- 1. Exposed public-schema RPCs are executable by authenticated users only
--    (not PUBLIC / anon), and counter RPCs require the right role.
-- 2. checkin_asset rejects a null auth context and compares ownership safely.
-- 3. asset-documents becomes a private bucket readable only by INV/PM roles;
--    the web app now serves short-lived signed URLs instead of public links.

-- ---------------------------------------------------------------------------
-- Counter RPCs: add role checks
-- ---------------------------------------------------------------------------
create or replace function public.next_asset_tag()
returns bigint
language plpgsql
security definer
set search_path = public
as $$
begin
  if not coalesce(public.is_inv(), false) then
    raise exception 'Only inventory managers can allocate asset tags';
  end if;
  return nextval('public.asset_tag_seq');
end;
$$;

create or replace function public.next_case_number()
returns bigint
language plpgsql
security definer
set search_path = public
as $$
begin
  if not coalesce(public.is_inv(), false) then
    raise exception 'Only inventory managers can allocate case codes';
  end if;
  return nextval('public.case_code_seq');
end;
$$;

create or replace function public.next_job_number(p_day date)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_n integer;
begin
  if not coalesce(public.is_pm(), false) then
    raise exception 'Only project managers can allocate job numbers';
  end if;
  if p_day is null then
    raise exception 'Missing day';
  end if;
  insert into public.job_counters (day, last_number)
  values (p_day, 1)
  on conflict (day)
    do update set last_number = public.job_counters.last_number + 1
  returning last_number into v_n;
  return v_n;
end;
$$;

create or replace function public.next_numbered_unit_numbers(p_category uuid, p_count integer)
returns bigint[]
language plpgsql
security definer
set search_path = public
as $$
declare
  start_n bigint;
  root_id uuid;
begin
  if not coalesce(public.is_inv(), false) then
    raise exception 'Only inventory managers can allocate unit codes';
  end if;
  if p_count is null or p_count < 1 or p_count > 10000 then
    raise exception 'Count must be between 1 and 10000';
  end if;

  with recursive ancestors as (
    select id, parent_id, 1 as depth from public.categories where id = p_category
    union all
    select c.id, c.parent_id, p.depth + 1
      from public.categories c
      join ancestors p on c.id = p.parent_id
     where p.depth < 20
  )
  select id into root_id from ancestors where parent_id is null limit 1;

  if root_id is null then
    raise exception 'Unknown category %', p_category;
  end if;

  insert into public.numbered_unit_counters (category_id, last_number)
  values (root_id, p_count)
  on conflict (category_id)
    do update set last_number = public.numbered_unit_counters.last_number + p_count
  returning last_number into start_n;

  return array(select n from generate_series(start_n - p_count + 1, start_n) n);
end;
$$;

-- ---------------------------------------------------------------------------
-- checkin_asset: reject anon/null auth and use null-safe ownership compare
-- ---------------------------------------------------------------------------
create or replace function public.checkin_asset(
  p_checkout uuid,
  p_condition public.condition,
  p_notes text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.checkouts%rowtype;
  v_asset uuid;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_row from public.checkouts where id = p_checkout and checked_in_at is null;
  if v_row.id is null then
    raise exception 'Checkout not found or already checked in';
  end if;

  -- Personal rows close only by their owner; project rows by any crew member.
  if v_row.project_id is null then
    if v_row.user_id is distinct from auth.uid() and not coalesce(public.is_inv(), false) then
      raise exception 'Not your checkout to close';
    end if;
  else
    if not public.is_assigned(v_row.project_id) then
      raise exception 'You are not assigned to this project';
    end if;
  end if;

  update public.checkouts
     set checked_in_at = now(),
         condition_in = coalesce(p_condition, 'good'),
         notes = concat_ws(' | ', notes, nullif(p_notes, ''))
   where id = p_checkout;

  if v_row.asset_id is not null then
    update public.assets
       set status = 'available', updated_at = now()
     where id = v_row.asset_id;
    v_asset := v_row.asset_id;
  end if;

  return v_asset;
end;
$$;

-- ---------------------------------------------------------------------------
-- Execute privileges: only authenticated (and service_role) may call app RPCs
-- ---------------------------------------------------------------------------
do $$
declare
  fn record;
begin
  for fn in
    select p.oid::regprocedure as signature
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.prokind = 'f'
       and p.prorettype <> 'trigger'::regtype
  loop
    execute format('revoke execute on function %s from public, anon', fn.signature);
    execute format('grant execute on function %s to authenticated, service_role', fn.signature);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Private asset documents bucket + signed-URL access
-- ---------------------------------------------------------------------------
update storage.buckets
   set public = false
 where id = 'asset-documents';

drop policy if exists asset_documents_storage_read on storage.objects;
create policy asset_documents_storage_read on storage.objects
  for select using (
    bucket_id = 'asset-documents'
    and (public.is_inv() or public.is_pm())
  );

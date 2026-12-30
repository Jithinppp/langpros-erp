-- A project item can only be scanned out once and back in once. After the
-- checkout is closed on a project, scanning the same asset or flight case on
-- that project again is rejected; techs cannot re-issue returned gear through
-- the scan flow. (Applies to project checkouts only; personal checkouts are
-- unchanged.)

create or replace function public.checkout_asset(
  p_asset uuid,
  p_condition public.condition,
  p_notes text,
  p_project uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if not coalesce(public.is_tech(), false) and not coalesce(public.is_inv(), false) then
    raise exception 'Only technicians can check out assets';
  end if;

  if p_project is not null then
    if not public.is_assigned(p_project) then
      raise exception 'You are not assigned to this project';
    end if;
    if exists (
      select 1 from public.projects
       where id = p_project and status in ('completed', 'cancelled')
    ) then
      raise exception 'That project is completed or cancelled';
    end if;
    if not exists (
      select 1 from public.project_items pi
       where pi.project_id = p_project
         and pi.asset_id = p_asset
    ) then
      raise exception 'That asset is not on this project''s gear list';
    end if;
    if exists (
      select 1 from public.checkouts
       where project_id = p_project
         and asset_id = p_asset
         and checked_in_at is not null
    ) then
      raise exception 'That asset was already returned on this project';
    end if;
  end if;

  update public.assets
     set status = 'checked_out', updated_at = now()
   where id = p_asset and deleted_at is null and status = 'available'
  returning id into v_id;

  if v_id is null then
    raise exception 'Asset is not available for checkout';
  end if;

  insert into public.checkouts (asset_id, project_id, user_id, checked_out_at, condition_out, notes)
  values (p_asset, p_project, auth.uid(), now(), coalesce(p_condition, 'good'), nullif(p_notes, ''))
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.checkout_case(p_case uuid, p_project uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
  v_units uuid[];
begin
  if not public.is_assigned(p_project) then
    raise exception 'You are not assigned to this project';
  end if;
  if exists (
    select 1 from public.projects
     where id = p_project and status in ('completed', 'cancelled')
  ) then
    raise exception 'That project is completed or cancelled';
  end if;

  if exists (
    select 1
      from public.checkouts c
      join public.numbered_units u on u.id = c.unit_id
     where c.project_id = p_project
       and c.checked_in_at is not null
       and u.case_id = p_case
       and u.deleted_at is null
  ) then
    raise exception 'That case was already returned on this project';
  end if;

  if not exists (
    select 1 from public.numbered_units
     where case_id = p_case and deleted_at is null and status = 'available'
  ) then
    raise exception 'That case has no units available';
  end if;

  -- Scanning the wrong case is still an error: every available unit must be a
  -- model the project planned as owned gear.
  if exists (
    select 1 from public.numbered_units u
     where u.case_id = p_case and u.deleted_at is null and u.status = 'available'
       and not exists (
         select 1 from public.project_items pi
          where pi.project_id = p_project
            and pi.subrent = false
            and pi.model_id = u.model_id
       )
  ) then
    raise exception 'That case has units not on this project''s gear list';
  end if;

  with planned as (
    select pi.model_id, sum(pi.quantity) as qty
      from public.project_items pi
     where pi.project_id = p_project
       and pi.subrent = false
       and pi.model_id is not null
     group by pi.model_id
  ), out_now as (
    select c.model_id, sum(c.quantity) as qty
      from public.checkouts c
     where c.project_id = p_project
       and c.checked_in_at is null
       and c.quantity is not null
     group by c.model_id
  ), candidates as (
    select u.id,
           row_number() over (partition by u.model_id order by u.code) as rn,
           coalesce(p.qty, 0) - coalesce(o.qty, 0) as remaining
      from public.numbered_units u
      join planned p on p.model_id = u.model_id
      left join out_now o on o.model_id = u.model_id
     where u.case_id = p_case
       and u.deleted_at is null
       and u.status = 'available'
  )
  select array_agg(id) into v_units
    from candidates
   where rn <= remaining;

  v_count := coalesce(array_length(v_units, 1), 0);
  if v_count = 0 then
    raise exception 'That case has no units left in the plan';
  end if;

  insert into public.checkouts (unit_id, project_id, user_id, checked_out_at)
  select u.id, p_project, auth.uid(), now()
    from public.numbered_units u
   where u.id = any(v_units);

  update public.numbered_units
     set status = 'checked_out', updated_at = now()
   where id = any(v_units) and status = 'available';

  return v_count;
end;
$$;

grant execute on function public.checkout_asset(uuid, public.condition, text, uuid) to authenticated, service_role;
grant execute on function public.checkout_case(uuid, uuid) to authenticated, service_role;

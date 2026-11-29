-- The scan functions trusted their callers: a direct RPC call could check out
-- gear that was never planned, or confirm a count larger than the plan. The
-- project gear list is now enforced in the database, where every door goes.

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
    -- The plan is the only door: the asset itself or its parent kit must be
    -- on the gear list.
    if not exists (
      select 1 from public.project_items pi
       where pi.project_id = p_project
         and (pi.asset_id = p_asset
              or pi.asset_id = (select parent_kit_id from public.assets where id = p_asset))
    ) then
      raise exception 'That asset is not on this project''s gear list';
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

  select count(*) into v_count
    from public.numbered_units u
   where u.case_id = p_case and u.deleted_at is null and u.status = 'available';

  if v_count = 0 then
    raise exception 'That case has no units available';
  end if;

  if exists (
    select 1 from public.numbered_units u
     where u.case_id = p_case and u.deleted_at is null and u.status = 'available'
       and not exists (
         select 1 from public.project_items pi
          where pi.project_id = p_project and pi.model_id = u.model_id
       )
  ) then
    raise exception 'That case has units not on this project''s gear list';
  end if;

  insert into public.checkouts (unit_id, project_id, user_id, checked_out_at)
  select u.id, p_project, auth.uid(), now()
    from public.numbered_units u
   where u.case_id = p_case and u.deleted_at is null and u.status = 'available';

  update public.numbered_units
     set status = 'checked_out', updated_at = now()
   where case_id = p_case and deleted_at is null and status = 'available';

  return v_count;
end;
$$;

create or replace function public.confirm_count_out(
  p_project uuid,
  p_model uuid,
  p_asset uuid,
  p_qty integer
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_planned integer;
  v_out integer;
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
  if (p_model is null) = (p_asset is null) then
    raise exception 'Pick a model or an asset to count';
  end if;
  if p_qty is null or p_qty < 1 or p_qty > 10000 then
    raise exception 'Count must be between 1 and 10000';
  end if;
  if exists (
    select 1 from public.checkouts
     where project_id = p_project
       and checked_in_at is null
       and quantity is not null
       and ((p_model is not null and model_id = p_model)
            or (p_asset is not null and asset_id = p_asset))
  ) then
    raise exception 'That count is already confirmed out — check it back in first';
  end if;

  select coalesce(sum(quantity), 0) into v_planned
    from public.project_items
   where project_id = p_project
     and ((p_model is not null and model_id = p_model)
          or (p_asset is not null and asset_id = p_asset));
  if v_planned = 0 then
    raise exception 'That item is not on this project''s gear list';
  end if;

  select coalesce(sum(quantity), 0) into v_out
    from public.checkouts
   where project_id = p_project
     and checked_in_at is null
     and quantity is not null
     and ((p_model is not null and model_id = p_model)
          or (p_asset is not null and asset_id = p_asset));
  if p_qty > v_planned - v_out then
    raise exception 'That count exceeds the % planned', v_planned - v_out;
  end if;

  insert into public.checkouts (model_id, asset_id, project_id, user_id, quantity, checked_out_at)
  values (p_model, p_asset, p_project, auth.uid(), p_qty, now())
  returning id into v_id;

  return v_id;
end;
$$;

grant execute on function public.checkout_asset(uuid, public.condition, text, uuid) to authenticated;
grant execute on function public.checkout_case(uuid, uuid) to authenticated;
grant execute on function public.confirm_count_out(uuid, uuid, uuid, integer) to authenticated;

-- Deleting an asset that is still out would orphan the checkout and lose the
-- trail. Refuse until it comes back.
create or replace function public.soft_delete_asset(p_asset uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kind text;
  v_removed integer;
begin
  if not coalesce(public.is_inv(), false) then
    raise exception 'Only the inventory manager can delete assets';
  end if;

  select kind into v_kind from public.assets
   where id = p_asset and deleted_at is null;
  if v_kind is null then
    raise exception 'Asset not found or already deleted';
  end if;

  if exists (
    select 1 from public.checkouts c
      join public.assets a on a.id = c.asset_id
     where c.checked_in_at is null
       and (a.id = p_asset or a.parent_kit_id = p_asset)
  ) then
    raise exception 'Check the asset back in before deleting it';
  end if;

  -- Off every live project gear list first, so nothing points at a ghost.
  delete from public.project_items where asset_id = p_asset;
  get diagnostics v_removed = row_count;

  -- A deleted kit releases its contents: the pieces become standalone stock
  -- again instead of living in a box that no longer exists.
  if v_kind = 'kit' then
    update public.assets set parent_kit_id = null
     where parent_kit_id = p_asset and deleted_at is null;
  end if;

  update public.assets set deleted_at = now() where id = p_asset;

  return v_removed;
end;
$$;

grant execute on function public.soft_delete_asset(uuid) to authenticated;

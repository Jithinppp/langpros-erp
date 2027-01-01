-- Extend tech gear proposals to cover the same workflow as Add gear:
-- serialized model groups, bulk counts, numbered models, kits, cases and
-- sub-rented rows. Pending duplicates are rejected by the RPC.

alter table public.project_gear_requests
  add column if not exists serialized_model_id uuid references public.models(id) on delete restrict,
  add column if not exists subrent boolean not null default false,
  add column if not exists supplier_id uuid references public.suppliers(id) on delete restrict;

alter table public.project_gear_requests
  drop constraint if exists project_gear_requests_one_target;
alter table public.project_gear_requests
  add constraint project_gear_requests_one_target check (
    ((asset_id is not null)::int
      + (model_id is not null)::int
      + (serialized_model_id is not null)::int
      + (case_id is not null)::int
      + (kit_id is not null)::int) = 1
  );

drop function if exists public.create_gear_request(uuid, uuid, uuid, uuid, uuid, integer, text);
drop function if exists public.update_gear_request(uuid, uuid, uuid, uuid, uuid, integer, text);
drop function if exists public.assert_gear_request_target(uuid, uuid, uuid, uuid, integer, text);

create or replace function public.assert_gear_request_target(
  p_asset uuid,
  p_model uuid,
  p_serialized_model uuid,
  p_case uuid,
  p_kit uuid,
  p_subrent boolean,
  p_supplier uuid,
  p_quantity integer,
  p_notes text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_targets integer;
begin
  v_targets := (p_asset is not null)::int + (p_model is not null)::int
    + (p_serialized_model is not null)::int
    + (p_case is not null)::int + (p_kit is not null)::int;
  if v_targets <> 1 then
    raise exception 'Pick exactly one gear item to request';
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 10000 then
    raise exception 'Quantity must be between 1 and 10000';
  end if;
  if char_length(coalesce(p_notes, '')) > 200 then
    raise exception 'Note is too long';
  end if;
  if coalesce(p_subrent, false) and p_model is null then
    raise exception 'Sub-rented requests must use a model';
  end if;

  if p_asset is not null and not exists (
    select 1 from public.assets where id = p_asset and deleted_at is null
  ) then
    raise exception 'That asset was not found';
  end if;
  if p_model is not null and not exists (
    select 1 from public.models where id = p_model and deleted_at is null
  ) then
    raise exception 'That model was not found';
  end if;
  if p_serialized_model is not null and not exists (
    select 1 from public.models where id = p_serialized_model and deleted_at is null
  ) then
    raise exception 'That model was not found';
  end if;
  if p_case is not null and not exists (
    select 1 from public.unit_cases where id = p_case and deleted_at is null
  ) then
    raise exception 'That flight case was not found';
  end if;
  if p_kit is not null and not exists (
    select 1 from public.kits where id = p_kit and deleted_at is null
  ) then
    raise exception 'That kit was not found';
  end if;
  if p_supplier is not null and not exists (
    select 1 from public.suppliers where id = p_supplier and deleted_at is null
  ) then
    raise exception 'That supplier was not found';
  end if;
end;
$$;

create or replace function public.create_gear_request(
  p_project uuid,
  p_asset uuid,
  p_model uuid,
  p_serialized_model uuid,
  p_case uuid,
  p_kit uuid,
  p_subrent boolean,
  p_supplier uuid,
  p_quantity integer,
  p_notes text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_subrent boolean := coalesce(p_subrent, false);
  v_supplier uuid := case when coalesce(p_subrent, false) then p_supplier else null end;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  if not public.gear_proposals_enabled() then
    raise exception 'Gear proposals are turned off for technicians';
  end if;
  if p_project is null or not public.is_assigned(p_project) then
    raise exception 'You are not assigned to this project';
  end if;
  if exists (
    select 1 from public.projects
     where id = p_project and status in ('completed', 'cancelled')
  ) then
    raise exception 'That project is completed or cancelled';
  end if;

  perform public.assert_gear_request_target(
    p_asset, p_model, p_serialized_model, p_case, p_kit,
    v_subrent, v_supplier, p_quantity, p_notes
  );

  if exists (
    select 1 from public.project_gear_requests r
     where r.project_id = p_project
       and r.status = 'pending'
       and (
         (p_asset is not null and r.asset_id = p_asset)
         or (p_model is not null and r.model_id = p_model
              and r.subrent = v_subrent
              and r.supplier_id is not distinct from v_supplier)
         or (p_serialized_model is not null and r.serialized_model_id = p_serialized_model)
         or (p_case is not null and r.case_id = p_case)
         or (p_kit is not null and r.kit_id = p_kit)
       )
  ) then
    raise exception 'That gear is already requested for this project';
  end if;

  if not v_subrent and (
    (p_asset is not null and exists (
      select 1 from public.project_items pi
       where pi.project_id = p_project and pi.asset_id = p_asset
    ))
    or (p_model is not null and exists (
      select 1 from public.project_items pi
       where pi.project_id = p_project and pi.model_id = p_model and not pi.subrent
    ))
    or (p_case is not null and exists (
      select 1 from public.project_items pi
       where pi.project_id = p_project and pi.case_id = p_case
    ))
    or (p_kit is not null and exists (
      select 1 from public.project_items pi
       where pi.project_id = p_project and pi.kit_id = p_kit
    ))
  ) then
    raise exception 'That gear is already on this project''s gear list';
  end if;

  insert into public.project_gear_requests (
    project_id, asset_id, model_id, serialized_model_id, case_id, kit_id,
    subrent, supplier_id, quantity, notes, requested_by
  )
  values (
    p_project, p_asset, p_model, p_serialized_model, p_case, p_kit,
    v_subrent, v_supplier, p_quantity,
    nullif(btrim(coalesce(p_notes, '')), ''), auth.uid()
  )
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.update_gear_request(
  p_request uuid,
  p_asset uuid,
  p_model uuid,
  p_serialized_model uuid,
  p_case uuid,
  p_kit uuid,
  p_subrent boolean,
  p_supplier uuid,
  p_quantity integer,
  p_notes text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.project_gear_requests%rowtype;
  v_subrent boolean := coalesce(p_subrent, false);
  v_supplier uuid := case when coalesce(p_subrent, false) then p_supplier else null end;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  if not public.gear_proposals_enabled() then
    raise exception 'Gear proposals are turned off for technicians';
  end if;

  select * into v_row from public.project_gear_requests
   where id = p_request and requested_by = auth.uid()
   for update;
  if v_row.id is null then
    raise exception 'That request was not found';
  end if;
  if v_row.status <> 'pending' then
    raise exception 'Only pending requests can be changed';
  end if;
  if not public.is_assigned(v_row.project_id) then
    raise exception 'You are not assigned to this project';
  end if;
  if exists (
    select 1 from public.projects
     where id = v_row.project_id and status in ('completed', 'cancelled')
  ) then
    raise exception 'That project is completed or cancelled';
  end if;

  perform public.assert_gear_request_target(
    p_asset, p_model, p_serialized_model, p_case, p_kit,
    v_subrent, v_supplier, p_quantity, p_notes
  );

  if exists (
    select 1 from public.project_gear_requests r
     where r.project_id = v_row.project_id
       and r.id <> p_request
       and r.status = 'pending'
       and (
         (p_asset is not null and r.asset_id = p_asset)
         or (p_model is not null and r.model_id = p_model
              and r.subrent = v_subrent
              and r.supplier_id is not distinct from v_supplier)
         or (p_serialized_model is not null and r.serialized_model_id = p_serialized_model)
         or (p_case is not null and r.case_id = p_case)
         or (p_kit is not null and r.kit_id = p_kit)
       )
  ) then
    raise exception 'That gear is already requested for this project';
  end if;

  update public.project_gear_requests
     set asset_id = p_asset,
         model_id = p_model,
         serialized_model_id = p_serialized_model,
         case_id = p_case,
         kit_id = p_kit,
         subrent = v_subrent,
         supplier_id = v_supplier,
         quantity = p_quantity,
         notes = nullif(btrim(coalesce(p_notes, '')), '')
   where id = p_request;

  return p_request;
end;
$$;

revoke all on function public.assert_gear_request_target(uuid, uuid, uuid, uuid, uuid, boolean, uuid, integer, text)
  from public, anon, authenticated;
revoke all on function public.create_gear_request(uuid, uuid, uuid, uuid, uuid, uuid, boolean, uuid, integer, text)
  from public, anon;
revoke all on function public.update_gear_request(uuid, uuid, uuid, uuid, uuid, uuid, boolean, uuid, integer, text)
  from public, anon;
grant execute on function public.create_gear_request(uuid, uuid, uuid, uuid, uuid, uuid, boolean, uuid, integer, text)
  to authenticated, service_role;
grant execute on function public.update_gear_request(uuid, uuid, uuid, uuid, uuid, uuid, boolean, uuid, integer, text)
  to authenticated, service_role;

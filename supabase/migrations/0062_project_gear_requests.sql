-- Technician gear proposals: techs can request gear lines on an assigned
-- project when the admin feature switch allows it; PM approves/rejects and
-- approved requests create normal project_items lines. Techs never write to
-- project_items directly and cannot change a request after review.

create table public.project_gear_requests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  asset_id uuid references public.assets(id) on delete restrict,
  model_id uuid references public.models(id) on delete restrict,
  case_id uuid references public.unit_cases(id) on delete restrict,
  kit_id uuid references public.kits(id) on delete restrict,
  quantity integer not null default 1 check (quantity > 0),
  notes text,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'withdrawn')),
  requested_by uuid not null references public.profiles(id) on delete restrict,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  project_item_id uuid references public.project_items(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_gear_requests_one_target check (
    ((asset_id is not null)::int
      + (model_id is not null)::int
      + (case_id is not null)::int
      + (kit_id is not null)::int) = 1
  )
);

create index project_gear_requests_project_idx
  on public.project_gear_requests(project_id);
create index project_gear_requests_status_idx
  on public.project_gear_requests(project_id, status);
create index project_gear_requests_requested_by_idx
  on public.project_gear_requests(requested_by);

alter table public.project_gear_requests enable row level security;

create policy project_gear_requests_read on public.project_gear_requests
  for select using (requested_by = auth.uid() or public.is_pm());
create policy project_gear_requests_pm_update on public.project_gear_requests
  for update using (public.is_pm()) with check (public.is_pm());

create trigger trg_project_gear_requests_updated
  before update on public.project_gear_requests
  for each row execute function public.set_updated_at();
create trigger trg_log_project_gear_requests
  after insert or update or delete on public.project_gear_requests
  for each row execute function public.log();

create or replace function public.gear_proposals_enabled()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
     where id = auth.uid() and role = 'TECH'
  )
  and not exists (
    select 1 from public.role_features
     where role = 'TECH'
       and feature = 'gear_proposals'
       and enabled = false
  );
$$;

create or replace function public.assert_gear_request_target(
  p_asset uuid,
  p_model uuid,
  p_case uuid,
  p_kit uuid,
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

  if p_asset is not null and not exists (
    select 1 from public.assets
     where id = p_asset and deleted_at is null
  ) then
    raise exception 'That asset was not found';
  end if;
  if p_model is not null and not exists (
    select 1 from public.models
     where id = p_model and deleted_at is null
  ) then
    raise exception 'That model was not found';
  end if;
  if p_case is not null and not exists (
    select 1 from public.unit_cases
     where id = p_case and deleted_at is null
  ) then
    raise exception 'That flight case was not found';
  end if;
  if p_kit is not null and not exists (
    select 1 from public.kits
     where id = p_kit and deleted_at is null
  ) then
    raise exception 'That kit was not found';
  end if;
end;
$$;

create or replace function public.create_gear_request(
  p_project uuid,
  p_asset uuid,
  p_model uuid,
  p_case uuid,
  p_kit uuid,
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
    p_asset, p_model, p_case, p_kit, p_quantity, p_notes
  );

  insert into public.project_gear_requests (
    project_id, asset_id, model_id, case_id, kit_id,
    quantity, notes, requested_by
  )
  values (
    p_project, p_asset, p_model, p_case, p_kit,
    p_quantity, nullif(btrim(coalesce(p_notes, '')), ''), auth.uid()
  )
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.update_gear_request(
  p_request uuid,
  p_asset uuid,
  p_model uuid,
  p_case uuid,
  p_kit uuid,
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
    p_asset, p_model, p_case, p_kit, p_quantity, p_notes
  );

  update public.project_gear_requests
     set asset_id = p_asset,
         model_id = p_model,
         case_id = p_case,
         kit_id = p_kit,
         quantity = p_quantity,
         notes = nullif(btrim(coalesce(p_notes, '')), '')
   where id = p_request;

  return p_request;
end;
$$;

create or replace function public.withdraw_gear_request(p_request uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.project_gear_requests%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_row from public.project_gear_requests
   where id = p_request and requested_by = auth.uid()
   for update;
  if v_row.id is null then
    raise exception 'That request was not found';
  end if;
  if v_row.status <> 'pending' then
    raise exception 'Only pending requests can be withdrawn';
  end if;

  update public.project_gear_requests
     set status = 'withdrawn'
   where id = p_request;

  return p_request;
end;
$$;

revoke all on function public.gear_proposals_enabled() from public, anon;
revoke all on function public.assert_gear_request_target(uuid, uuid, uuid, uuid, integer, text)
  from public, anon, authenticated;
revoke all on function public.create_gear_request(uuid, uuid, uuid, uuid, uuid, integer, text)
  from public, anon;
revoke all on function public.update_gear_request(uuid, uuid, uuid, uuid, uuid, integer, text)
  from public, anon;
revoke all on function public.withdraw_gear_request(uuid) from public, anon;
grant execute on function public.create_gear_request(uuid, uuid, uuid, uuid, uuid, integer, text)
  to authenticated, service_role;
grant execute on function public.update_gear_request(uuid, uuid, uuid, uuid, uuid, integer, text)
  to authenticated, service_role;
grant execute on function public.withdraw_gear_request(uuid) to authenticated, service_role;
grant execute on function public.gear_proposals_enabled() to authenticated, service_role;

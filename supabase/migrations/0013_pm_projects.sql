-- PM module: clients, crew assignments, flight cases, polymorphic gear lines
-- and checkouts, PM/TECH policies, and the scan functions. No hard deletes;
-- checkouts themselves get no Log trigger (they are already an event ledger).

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.is_pm()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'PM');
$$;

-- ---------------------------------------------------------------------------
-- Clients
-- ---------------------------------------------------------------------------
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact text,
  phone text,
  email text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.clients enable row level security;
create policy clients_pm_all on public.clients
  for all using (public.is_pm()) with check (public.is_pm());
create policy clients_read on public.clients
  for select using (auth.role() = 'authenticated');

create trigger trg_log_clients after insert or update or delete on public.clients
  for each row execute function public.log();

-- ---------------------------------------------------------------------------
-- Crew assignments
-- ---------------------------------------------------------------------------
create table public.project_assignments (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

alter table public.project_assignments enable row level security;
create policy assignments_pm_all on public.project_assignments
  for all using (public.is_pm()) with check (public.is_pm());
create policy assignments_read on public.project_assignments
  for select using (auth.role() = 'authenticated');

-- Crew pickers and the calendar show names, so profiles are an internal
-- staff directory for every signed-in role.
create policy profiles_read on public.profiles
  for select using (auth.role() = 'authenticated');

create trigger trg_log_project_assignments
  after insert or update or delete on public.project_assignments
  for each row execute function public.log();

-- Scanning is for the assigned crew (or INV); visibility is for everyone.
create or replace function public.is_assigned(p_project uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_inv()
      or exists (
        select 1 from public.project_assignments
         where project_id = p_project and user_id = auth.uid()
      );
$$;

-- ---------------------------------------------------------------------------
-- Projects: client becomes a reference; job numbers get a per-day counter
-- ---------------------------------------------------------------------------
alter table public.projects
  add column client_id uuid references public.clients(id) on delete set null;
alter table public.projects drop column client;

create table public.job_counters (
  day date primary key,
  last_number integer not null default 0
);

create or replace function public.next_job_number(p_day date)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_n integer;
begin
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

grant execute on function public.next_job_number(date) to authenticated;

-- Projects: PM writes, everyone reads (techs see every project).
create policy projects_pm_all on public.projects
  for all using (public.is_pm()) with check (public.is_pm());
create policy projects_read on public.projects
  for select using (auth.role() = 'authenticated');

create policy project_types_pm_all on public.project_types
  for all using (public.is_pm()) with check (public.is_pm());
-- project_types_read already exists from 0001 (authenticated read).

-- ---------------------------------------------------------------------------
-- Flight cases
-- ---------------------------------------------------------------------------
create table public.unit_cases (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.unit_cases enable row level security;
create policy unit_cases_inv_all on public.unit_cases
  for all using (public.is_inv()) with check (public.is_inv());
create policy unit_cases_read on public.unit_cases
  for select using (auth.role() = 'authenticated');

create trigger trg_log_unit_cases
  after insert or update or delete on public.unit_cases
  for each row execute function public.log();

alter table public.numbered_units
  add column case_id uuid references public.unit_cases(id) on delete set null;
create index numbered_units_case_idx on public.numbered_units(case_id);

create sequence public.case_code_seq start 1;
create or replace function public.next_case_number()
returns bigint
language sql
security definer
set search_path = public
as $$
  select nextval('public.case_code_seq');
$$;

grant execute on function public.next_case_number() to authenticated;

-- ---------------------------------------------------------------------------
-- Gear lines: an asset OR a model count, plus the subrent flag
-- ---------------------------------------------------------------------------
alter table public.project_items
  alter column asset_id drop not null,
  add column model_id uuid references public.models(id) on delete restrict,
  add column subrent boolean not null default false,
  add constraint project_items_one_target
    check ((asset_id is null) <> (model_id is null));
create index project_items_model_idx on public.project_items(model_id);

create policy project_items_pm_all on public.project_items
  for all using (public.is_pm()) with check (public.is_pm());
create policy project_items_read on public.project_items
  for select using (auth.role() = 'authenticated');

create trigger trg_log_project_items
  after insert or update or delete on public.project_items
  for each row execute function public.log();

create trigger trg_log_projects
  after insert or update or delete on public.projects
  for each row execute function public.log();

-- ---------------------------------------------------------------------------
-- Checkouts: an asset, a specific unit, or a loose count of a model
-- ---------------------------------------------------------------------------
alter table public.checkouts
  alter column asset_id drop not null,
  add column unit_id uuid references public.numbered_units(id) on delete restrict,
  add column model_id uuid references public.models(id) on delete restrict,
  add column quantity integer,
  add column quantity_in integer,
  add constraint checkouts_one_target check (
    (asset_id is null)::int + (unit_id is null)::int + (model_id is null)::int = 1
  ),
  add constraint checkouts_qty_pos check (quantity is null or quantity > 0),
  add constraint checkouts_qty_in check (quantity_in is null or quantity_in > 0);

create index checkouts_project_idx on public.checkouts(project_id);
create index checkouts_unit_idx on public.checkouts(unit_id);
create index checkouts_model_idx on public.checkouts(model_id);

create policy checkouts_pm_read on public.checkouts
  for select using (public.is_pm());
-- 0012 shipped a narrower tech policy; replace it with the crew-aware one.
drop policy if exists checkouts_tech_read on public.checkouts;
-- Techs see their own personal rows and every row of projects they crew.
create policy checkouts_tech_read on public.checkouts
  for select using (
    user_id = auth.uid()
    or (
      project_id is not null
      and exists (
        select 1 from public.project_assignments
         where project_id = checkouts.project_id and user_id = auth.uid()
      )
    )
  );

-- PM and TECH read inventory to plan and fulfil gear lists.
create policy assets_pm_read on public.assets
  for select using (public.is_pm() and deleted_at is null);
create policy numbered_units_tech_read on public.numbered_units
  for select using (public.is_tech() and deleted_at is null);
create policy numbered_units_pm_read on public.numbered_units
  for select using (public.is_pm() and deleted_at is null);

-- ---------------------------------------------------------------------------
-- Scan functions (the only write door for TECH/PM)
-- ---------------------------------------------------------------------------
drop function public.checkout_asset(uuid, public.condition, text);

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
  select * into v_row from public.checkouts where id = p_checkout and checked_in_at is null;
  if v_row.id is null then
    raise exception 'Checkout not found or already checked in';
  end if;

  -- Personal rows close only by their owner; project rows by any crew member.
  if v_row.project_id is null then
    if v_row.user_id <> auth.uid() and not public.is_inv() then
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

-- One case scan = one row per specific unit it holds right now.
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

-- Case check-in closes open unit rows by CURRENT membership: a unit swapped
-- out mid-event simply stays out and stays visible on the project.
create or replace function public.checkin_case(p_case uuid, p_project uuid)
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

  update public.checkouts c
     set checked_in_at = now()
   where c.project_id = p_project
     and c.checked_in_at is null
     and c.unit_id in (
       select id from public.numbered_units where case_id = p_case and deleted_at is null
     );
  get diagnostics v_count = row_count;

  update public.numbered_units
     set status = 'available', updated_at = now()
   where case_id = p_case and deleted_at is null and status = 'checked_out';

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

  insert into public.checkouts (model_id, asset_id, project_id, user_id, quantity, checked_out_at)
  values (p_model, p_asset, p_project, auth.uid(), p_qty, now())
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.confirm_count_in(p_checkout uuid, p_qty_in integer)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.checkouts%rowtype;
begin
  select * into v_row from public.checkouts
   where id = p_checkout and checked_in_at is null and quantity is not null;
  if v_row.id is null then
    raise exception 'Count checkout not found or already confirmed back';
  end if;
  if not public.is_assigned(v_row.project_id) then
    raise exception 'You are not assigned to this project';
  end if;
  if p_qty_in is null or p_qty_in < 1 or p_qty_in > v_row.quantity then
    raise exception 'Returned count must be between 1 and %', v_row.quantity;
  end if;

  update public.checkouts
     set checked_in_at = now(), quantity_in = p_qty_in
   where id = p_checkout;

  return v_row.id;
end;
$$;

grant execute on function public.checkout_asset(uuid, public.condition, text, uuid) to authenticated;
grant execute on function public.checkin_asset(uuid, public.condition, text) to authenticated;
grant execute on function public.checkout_case(uuid, uuid) to authenticated;
grant execute on function public.checkin_case(uuid, uuid) to authenticated;
grant execute on function public.confirm_count_out(uuid, uuid, uuid, integer) to authenticated;
grant execute on function public.confirm_count_in(uuid, integer) to authenticated;

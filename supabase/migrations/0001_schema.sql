-- LangPros ERP — inventory schema
-- Supabase / Postgres. Apply in the Supabase SQL editor or via CLI.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.role as enum ('INV', 'PM', 'TECH');
create type public.asset_kind as enum ('serialized', 'bulk', 'kit');
create type public.ownership as enum ('owned', 'subrental', 'client');
create type public.asset_status as enum ('available', 'checked_out', 'in_repair', 'retired');
create type public.condition as enum ('excellent', 'good', 'fair', 'poor');
create type public.maint_type as enum ('repair', 'service', 'inspection', 'safety_test');
create type public.frequency as enum ('daily', 'weekly', 'monthly', 'quarterly', 'yearly');
create type public.project_status as enum ('draft', 'confirmed', 'prep', 'on_site', 'completed', 'cancelled');

-- ---------------------------------------------------------------------------
-- Sequence for globally-unique asset tags
-- ---------------------------------------------------------------------------
create sequence public.asset_tag_seq start 1;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.categories(id) on delete restrict,
  name text not null,
  code text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.models (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete restrict,
  name text not null,
  make text,
  description text,
  specs jsonb not null default '{}'::jsonb,
  weight_kg numeric(10,3),
  dimensions text,
  image_url text,
  manual_url text,
  replacement_cost numeric(12,2),
  custom_fields jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.locations (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.locations(id) on delete restrict,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.assets (
  id uuid primary key default gen_random_uuid(),
  model_id uuid references public.models(id) on delete restrict,
  kind public.asset_kind not null,
  name text,
  asset_tag text unique,
  serial_number text,
  quantity integer not null default 1,
  min_stock integer not null default 0,
  status public.asset_status not null default 'available',
  condition public.condition not null default 'good',
  ownership public.ownership not null default 'owned',
  location_id uuid references public.locations(id) on delete restrict,
  parent_kit_id uuid references public.assets(id) on delete restrict,
  purchase_date date,
  purchase_cost numeric(12,2),
  vendor text,
  invoice_no text,
  case_number text,
  warranty_until date,
  notes text,
  custom_fields jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint assets_qty_nonneg check (quantity >= 0),
  constraint assets_minstock_nonneg check (min_stock >= 0),
  constraint assets_serialized_qty_one check (kind = 'bulk' or quantity = 1),
  constraint assets_serialized_tag check (kind = 'bulk' or asset_tag is not null),
  constraint assets_bulk_no_kit check (kind <> 'bulk' or parent_kit_id is null)
);

create table public.asset_images (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.assets(id) on delete cascade,
  storage_path text not null,
  is_primary boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.project_types (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text unique not null,
  created_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  job_id text unique not null,
  project_type_id uuid references public.project_types(id) on delete restrict,
  client text,
  event_name text,
  load_in_date date,
  load_out_date date,
  venue text,
  hall_name text,
  address text,
  city text,
  postcode text,
  lat numeric(10,7),
  lng numeric(10,7),
  status public.project_status not null default 'draft',
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.project_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  asset_id uuid not null references public.assets(id) on delete restrict,
  quantity integer not null default 1,
  notes text,
  created_at timestamptz not null default now(),
  constraint project_items_qty_pos check (quantity > 0)
);

create table public.checkouts (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.assets(id) on delete restrict,
  project_id uuid references public.projects(id) on delete set null,
  user_id uuid references auth.users(id) on delete set null,
  checked_out_at timestamptz,
  checked_in_at timestamptz,
  condition_out public.condition,
  condition_in public.condition,
  notes text,
  created_at timestamptz not null default now()
);

create table public.maintenance_schedules (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.assets(id) on delete cascade,
  name text not null,
  type public.maint_type not null default 'service',
  frequency public.frequency not null default 'monthly',
  interval integer not null default 1,
  last_done_date date,
  next_due_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint schedules_interval_pos check (interval > 0)
);

create table public.maintenance_records (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.assets(id) on delete cascade,
  schedule_id uuid references public.maintenance_schedules(id) on delete set null,
  type public.maint_type not null,
  date date not null,
  cost numeric(12,2),
  performed_by text,
  description text,
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id uuid,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role public.role not null default 'TECH',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Indexes (Postgres does not auto-index FK columns)
-- ---------------------------------------------------------------------------
create index idx_categories_parent on public.categories(parent_id);
create index idx_models_category on public.models(category_id);
create index idx_locations_parent on public.locations(parent_id);
create index idx_assets_model on public.assets(model_id);
create index idx_assets_kind on public.assets(kind);
create index idx_assets_location on public.assets(location_id);
create index idx_assets_parent_kit on public.assets(parent_kit_id);
create unique index assets_serial_number_key on public.assets (serial_number)
  where serial_number is not null;
create index idx_asset_images_asset on public.asset_images(asset_id);
create index idx_maintenance_schedules_asset on public.maintenance_schedules(asset_id);
create index idx_maintenance_schedules_due on public.maintenance_schedules(next_due_date);
create index idx_maintenance_records_asset on public.maintenance_records(asset_id);
create index idx_audit_logs_entity on public.audit_logs(entity, entity_id);
create index idx_project_items_project on public.project_items(project_id);
create index idx_project_items_asset on public.project_items(asset_id);

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_categories_updated before update on public.categories
  for each row execute function public.set_updated_at();
create trigger trg_models_updated before update on public.models
  for each row execute function public.set_updated_at();
create trigger trg_locations_updated before update on public.locations
  for each row execute function public.set_updated_at();
create trigger trg_assets_updated before update on public.assets
  for each row execute function public.set_updated_at();
create trigger trg_projects_updated before update on public.projects
  for each row execute function public.set_updated_at();
create trigger trg_maintenance_schedules_updated before update on public.maintenance_schedules
  for each row execute function public.set_updated_at();
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Audit trail trigger (SECURITY DEFINER so it writes regardless of RLS)
-- ---------------------------------------------------------------------------
create or replace function public.audit_log()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_entity_id uuid;
  v_before jsonb;
  v_after jsonb;
begin
  if tg_op = 'DELETE' then
    v_entity_id := old.id;
    v_before := to_jsonb(old);
    v_after := null;
  elsif tg_op = 'UPDATE' then
    v_entity_id := new.id;
    v_before := to_jsonb(old);
    v_after := to_jsonb(new);
  else
    v_entity_id := new.id;
    v_before := null;
    v_after := to_jsonb(new);
  end if;

  insert into public.audit_logs (actor_id, action, entity, entity_id, before, after)
  values (auth.uid(), tg_op, tg_table_name, v_entity_id, v_before, v_after);

  return coalesce(new, old);
end;
$$;

create trigger trg_audit_assets after insert or update or delete on public.assets
  for each row execute function public.audit_log();
create trigger trg_audit_models after insert or update or delete on public.models
  for each row execute function public.audit_log();
create trigger trg_audit_categories after insert or update or delete on public.categories
  for each row execute function public.audit_log();
create trigger trg_audit_locations after insert or update or delete on public.locations
  for each row execute function public.audit_log();
create trigger trg_audit_maintenance_schedules after insert or update or delete on public.maintenance_schedules
  for each row execute function public.audit_log();
create trigger trg_audit_maintenance_records after insert or update or delete on public.maintenance_records
  for each row execute function public.audit_log();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
create or replace function public.is_inv()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'INV');
$$;

alter table public.categories enable row level security;
alter table public.models enable row level security;
alter table public.locations enable row level security;
alter table public.assets enable row level security;
alter table public.asset_images enable row level security;
alter table public.project_types enable row level security;
alter table public.projects enable row level security;
alter table public.project_items enable row level security;
alter table public.checkouts enable row level security;
alter table public.maintenance_schedules enable row level security;
alter table public.maintenance_records enable row level security;
alter table public.audit_logs enable row level security;
alter table public.profiles enable row level security;

-- profiles: self access, plus INV can read all profiles (e.g. audit actor names).
-- `role` is not user-editable — promotion to INV is an admin step done as
-- postgres (which bypasses RLS).
create policy profiles_select_own on public.profiles
  for select using (id = auth.uid() or public.is_inv());
create policy profiles_insert_own on public.profiles
  for insert with check (id = auth.uid() and role = 'TECH');
create policy profiles_update_own on public.profiles
  for update using (id = auth.uid())
  with check (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()));

-- reference data: readable by any authenticated user, writable by INV
create policy categories_read on public.categories
  for select using (auth.role() = 'authenticated');
create policy categories_inv_all on public.categories
  for all using (public.is_inv()) with check (public.is_inv());

create policy models_read on public.models
  for select using (auth.role() = 'authenticated');
create policy models_inv_all on public.models
  for all using (public.is_inv()) with check (public.is_inv());

create policy locations_read on public.locations
  for select using (auth.role() = 'authenticated');
create policy locations_inv_all on public.locations
  for all using (public.is_inv()) with check (public.is_inv());

create policy project_types_read on public.project_types
  for select using (auth.role() = 'authenticated');
create policy project_types_inv_all on public.project_types
  for all using (public.is_inv()) with check (public.is_inv());

-- inventory: INV only
create policy assets_inv_all on public.assets
  for all using (public.is_inv()) with check (public.is_inv());
create policy asset_images_inv_all on public.asset_images
  for all using (public.is_inv()) with check (public.is_inv());
create policy maintenance_schedules_inv_all on public.maintenance_schedules
  for all using (public.is_inv()) with check (public.is_inv());
create policy maintenance_records_inv_all on public.maintenance_records
  for all using (public.is_inv()) with check (public.is_inv());

-- audit log: read-only for INV (writes happen via the SECURITY DEFINER trigger)
create policy audit_logs_inv_read on public.audit_logs
  for select using (public.is_inv());

-- projects/checkouts: INV read for now (PM/TECH policies land with those modules)
create policy projects_inv_read on public.projects
  for select using (public.is_inv());
create policy project_items_inv_read on public.project_items
  for select using (public.is_inv());
create policy checkouts_inv_read on public.checkouts
  for select using (public.is_inv());

-- Archive (soft delete) for the remaining entities that still hard delete:
-- categories, models, locations, project types, clients, venues, kits and
-- flight cases. Archived rows stay in the database for history and audit;
-- live queries filter them out. Permanent delete helpers are removed so the
-- app has one delete path: archive.

alter table public.categories add column if not exists deleted_at timestamptz;
alter table public.models add column if not exists deleted_at timestamptz;
alter table public.locations add column if not exists deleted_at timestamptz;
alter table public.project_types add column if not exists deleted_at timestamptz;
alter table public.clients add column if not exists deleted_at timestamptz;
alter table public.venues add column if not exists deleted_at timestamptz;
alter table public.kits add column if not exists deleted_at timestamptz;
alter table public.unit_cases add column if not exists deleted_at timestamptz;

create index if not exists categories_deleted_idx on public.categories(deleted_at)
  where deleted_at is not null;
create index if not exists models_deleted_idx on public.models(deleted_at)
  where deleted_at is not null;
create index if not exists locations_deleted_idx on public.locations(deleted_at)
  where deleted_at is not null;
create index if not exists project_types_deleted_idx on public.project_types(deleted_at)
  where deleted_at is not null;
create index if not exists clients_deleted_idx on public.clients(deleted_at)
  where deleted_at is not null;
create index if not exists venues_deleted_idx on public.venues(deleted_at)
  where deleted_at is not null;
create index if not exists kits_deleted_idx on public.kits(deleted_at)
  where deleted_at is not null;
create index if not exists unit_cases_deleted_idx on public.unit_cases(deleted_at)
  where deleted_at is not null;

-- Permanent delete doors are gone. Existing archived lists stay read-only.
drop function if exists public.hard_delete_asset(uuid);
drop function if exists public.hard_delete_assets(uuid[]);
drop function if exists public.hard_delete_numbered_unit(uuid);
drop function if exists public.hard_delete_numbered_units(uuid[]);
drop function if exists public.hard_delete_suppliers(uuid[]);
drop function if exists public.hard_delete_subrent(uuid[]);

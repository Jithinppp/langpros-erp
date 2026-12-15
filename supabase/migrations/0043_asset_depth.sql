-- 0043: Asset depth — hire rates, extra identifiers, stock history, damage
-- reports and per-asset documents.

-- ---------------------------------------------------------------------------
-- Hire rates live on the model: one price for the catalogue, not per unit.
-- Replacement cost stays "what it costs to buy again"; these are what a
-- client pays to hire it.
-- ---------------------------------------------------------------------------
alter table public.models
  add column day_rate numeric(12, 2) check (day_rate >= 0),
  add column week_rate numeric(12, 2) check (week_rate >= 0);

-- ---------------------------------------------------------------------------
-- More ways to identify a unit: the supplier's own serial and a barcode
-- that may differ from our asset tag. asset_tag stays the unique key.
-- ---------------------------------------------------------------------------
alter table public.assets
  add column barcode text,
  add column supplier_serial text;

-- ---------------------------------------------------------------------------
-- Stock movements: every bulk quantity change is written down, so "why are
-- there 4 left" has an answer.
-- ---------------------------------------------------------------------------
create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.assets(id) on delete cascade,
  delta integer not null,
  reason text not null default 'adjustment',
  note text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint stock_movements_delta_nonzero check (delta <> 0)
);

create index stock_movements_asset_idx
  on public.stock_movements(asset_id, created_at desc);

alter table public.stock_movements enable row level security;

create policy stock_movements_inv_read on public.stock_movements
  for select using (public.is_inv());
create policy stock_movements_pm_read on public.stock_movements
  for select using (public.is_pm());

-- Written only by the trigger below; no insert/update policy means no direct
-- access from the client.
create or replace function public.log_stock_movement()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.kind = 'bulk' and new.quantity is distinct from old.quantity then
    insert into public.stock_movements (asset_id, delta, created_by)
    values (new.id, new.quantity - old.quantity, auth.uid());
  end if;
  return new;
end;
$$;

create trigger trg_log_stock_movement
  after update of quantity on public.assets
  for each row execute function public.log_stock_movement();

-- ---------------------------------------------------------------------------
-- Damage reports: a written record of what broke, what it cost, and (when
-- known) which project it came back from.
-- ---------------------------------------------------------------------------
create table public.damage_reports (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.assets(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  note text not null,
  cost numeric(12, 2) check (cost >= 0),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index damage_reports_asset_idx
  on public.damage_reports(asset_id, created_at desc);

alter table public.damage_reports enable row level security;

create policy damage_reports_inv_all on public.damage_reports
  for all using (public.is_inv()) with check (public.is_inv());
create policy damage_reports_pm_all on public.damage_reports
  for all using (public.is_pm()) with check (public.is_pm());
create policy damage_reports_tech_read on public.damage_reports
  for select using (public.is_tech());

-- ---------------------------------------------------------------------------
-- Per-asset documents: invoices, manuals, test certificates. Photos keep
-- their own table; these are files.
-- ---------------------------------------------------------------------------
create table public.asset_documents (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.assets(id) on delete cascade,
  name text not null,
  kind text not null default 'other'
    check (kind in ('invoice', 'manual', 'certificate', 'other')),
  storage_path text not null,
  created_at timestamptz not null default now()
);

create index asset_documents_asset_idx
  on public.asset_documents(asset_id, created_at desc);

alter table public.asset_documents enable row level security;

create policy asset_documents_inv_all on public.asset_documents
  for all using (public.is_inv()) with check (public.is_inv());
create policy asset_documents_pm_read on public.asset_documents
  for select using (public.is_pm());

insert into storage.buckets (id, name, public)
values ('asset-documents', 'asset-documents', true)
on conflict (id) do nothing;

create policy asset_documents_storage_read on storage.objects
  for select using (bucket_id = 'asset-documents');
create policy asset_documents_storage_write on storage.objects
  for insert with check (
    bucket_id = 'asset-documents' and public.is_inv()
  );
create policy asset_documents_storage_delete on storage.objects
  for delete using (
    bucket_id = 'asset-documents' and public.is_inv()
  );

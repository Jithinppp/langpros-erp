-- 0034: Sub-rented inventory. A master list of gear rented in from
-- suppliers/vendors, managed on /inv/subrent by INV and PM. Projects add
-- subrented lines from this list instead of creating subrented rows from
-- scratch on the project page.

create table public.subrent_inventory (
  id uuid primary key default gen_random_uuid(),
  model_id uuid not null references public.models(id) on delete restrict,
  quantity integer not null default 1 check (quantity > 0),
  rental_rate numeric(10, 2) check (rental_rate >= 0),
  supplier_id uuid references public.suppliers(id) on delete set null,
  industry_details text,
  status text not null default 'active' check (status in ('active', 'depleted', 'returned')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.subrent_inventory enable row level security;

-- INV manages everything.
create policy subrent_inventory_inv_all on public.subrent_inventory
  for all using (public.is_inv()) with check (public.is_inv());

-- PMs can read all subrented inventory and create/update their own entries.
create policy subrent_inventory_pm_read on public.subrent_inventory
  for select using (public.is_pm());

create policy subrent_inventory_pm_insert on public.subrent_inventory
  for insert with check (public.is_pm());

create policy subrent_inventory_pm_update on public.subrent_inventory
  for update using (public.is_pm()) with check (public.is_pm());

-- TECHs can read but not write.
create policy subrent_inventory_tech_read on public.subrent_inventory
  for select using (public.is_tech());

grant select, insert, update, delete on public.subrent_inventory to authenticated;

-- Suppliers become a managed table: assets' free-text vendor column turns
-- into a reference, with existing vendor names carried over. Contacts are
-- structured (name, phone, role) and the supplier carries a website.
create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contacts jsonb not null default '[]'::jsonb,
  website text,
  email text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.suppliers enable row level security;
create policy suppliers_inv_all on public.suppliers
  for all using (public.is_inv()) with check (public.is_inv());
create policy suppliers_read on public.suppliers
  for select using (auth.role() = 'authenticated');

create trigger trg_log_suppliers after insert or update or delete on public.suppliers
  for each row execute function public.log();

alter table public.assets
  add column supplier_id uuid references public.suppliers(id) on delete set null;

-- Carry over: every distinct vendor name becomes a supplier, and every
-- asset's vendor is linked to it.
insert into public.suppliers (name)
select distinct trim(vendor)
  from public.assets
 where vendor is not null and trim(vendor) <> '';

update public.assets a
   set supplier_id = s.id
  from public.suppliers s
 where trim(a.vendor) = s.name
   and a.supplier_id is null;

alter table public.assets drop column vendor;

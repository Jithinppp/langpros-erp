-- 0046: One invoice per batch of numbered units. Buying 100 receivers is one
-- vendor invoice, one date and one total; the purchase row holds that once
-- and each unit links to it. Also lets an archived unit be permanently
-- deleted, mirroring hard_delete_asset.

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  vendor text,
  invoice_no text,
  purchase_date date,
  total_cost numeric(12,2) check (total_cost >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.purchases enable row level security;
create policy purchases_inv_all on public.purchases
  for all using (public.is_inv()) with check (public.is_inv());
create policy purchases_read on public.purchases
  for select using (auth.role() = 'authenticated');

create trigger trg_log_purchases
  after insert or update or delete on public.purchases
  for each row execute function public.log();

alter table public.numbered_units
  add column purchase_id uuid references public.purchases(id) on delete set null;
create index numbered_units_purchase_idx on public.numbered_units(purchase_id);

-- Permanent delete mirrors hard_delete_asset: archived rows only, INV only,
-- and the unit's checkout history goes with it.
create or replace function public.hard_delete_numbered_unit(p_unit uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not coalesce(public.is_inv(), false) then
    raise exception 'Only the inventory manager can delete units';
  end if;

  if not exists (
    select 1 from public.numbered_units
    where id = p_unit and deleted_at is not null
  ) then
    raise exception 'Only an archived unit can be permanently deleted';
  end if;

  delete from public.checkouts where unit_id = p_unit;
  delete from public.numbered_units where id = p_unit and deleted_at is not null;
end;
$$;

grant execute on function public.hard_delete_numbered_unit(uuid) to authenticated;

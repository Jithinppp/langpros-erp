-- 0049: Archive (soft delete) for suppliers and sub-rented items, permanent
-- delete from the archived lists, and bulk permanent delete for archived
-- assets and numbered units. Same pattern as assets: archived rows are
-- reachable only through the archived pages.

alter table public.suppliers add column deleted_at timestamptz;
alter table public.subrent_inventory add column deleted_at timestamptz;

create index suppliers_deleted_idx on public.suppliers(deleted_at)
  where deleted_at is not null;
create index subrent_inventory_deleted_idx on public.subrent_inventory(deleted_at)
  where deleted_at is not null;

-- ---------------------------------------------------------------------------
-- Archived lists (security definer: INV only, and the live lists filter
-- deleted_at out themselves).

create or replace function public.list_archived_suppliers()
returns table (
  id uuid,
  name text,
  email text,
  website text,
  deleted_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select s.id, s.name, s.email, s.website, s.deleted_at
  from public.suppliers s
  where s.deleted_at is not null
    and coalesce(public.is_inv(), false)
  order by s.deleted_at desc;
$$;

grant execute on function public.list_archived_suppliers() to authenticated;

create or replace function public.list_archived_subrent()
returns table (
  id uuid,
  model_name text,
  make text,
  category_name text,
  quantity integer,
  rental_rate numeric,
  supplier_name text,
  status text,
  deleted_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    i.id,
    m.name,
    m.make,
    case
      when p.name is not null then p.name || ' · ' || c.name
      else c.name
    end,
    i.quantity,
    i.rental_rate,
    s.name,
    i.status,
    i.deleted_at
  from public.subrent_inventory i
  left join public.models m on m.id = i.model_id
  left join public.categories c on c.id = m.category_id
  left join public.categories p on p.id = c.parent_id
  left join public.suppliers s on s.id = i.supplier_id
  where i.deleted_at is not null
    and coalesce(public.is_inv(), false)
  order by i.deleted_at desc;
$$;

grant execute on function public.list_archived_subrent() to authenticated;

-- ---------------------------------------------------------------------------
-- Permanent deletes. Only rows already archived can go, INV only.

create or replace function public.hard_delete_suppliers(p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not coalesce(public.is_inv(), false) then
    raise exception 'Only the inventory manager can delete suppliers';
  end if;

  if exists (
    select 1 from public.suppliers
    where id = any(p_ids) and deleted_at is null
  ) then
    raise exception 'Only an archived supplier can be permanently deleted';
  end if;

  delete from public.suppliers where id = any(p_ids) and deleted_at is not null;
end;
$$;

grant execute on function public.hard_delete_suppliers(uuid[]) to authenticated;

create or replace function public.hard_delete_subrent(p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not coalesce(public.is_inv(), false) then
    raise exception 'Only the inventory manager can delete sub-rented items';
  end if;

  if exists (
    select 1 from public.subrent_inventory
    where id = any(p_ids) and deleted_at is null
  ) then
    raise exception 'Only an archived sub-rented item can be permanently deleted';
  end if;

  delete from public.subrent_inventory where id = any(p_ids) and deleted_at is not null;
end;
$$;

grant execute on function public.hard_delete_subrent(uuid[]) to authenticated;

create or replace function public.hard_delete_assets(p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not coalesce(public.is_inv(), false) then
    raise exception 'Only the inventory manager can delete assets';
  end if;

  if exists (
    select 1 from public.assets where id = any(p_ids) and deleted_at is null
  ) then
    raise exception 'Only an archived asset can be permanently deleted';
  end if;

  delete from public.project_items where asset_id = any(p_ids);
  delete from public.checkouts where asset_id = any(p_ids);
  delete from public.assets where id = any(p_ids) and deleted_at is not null;
end;
$$;

grant execute on function public.hard_delete_assets(uuid[]) to authenticated;

create or replace function public.hard_delete_numbered_units(p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not coalesce(public.is_inv(), false) then
    raise exception 'Only the inventory manager can delete units';
  end if;

  if exists (
    select 1 from public.numbered_units
    where id = any(p_ids) and deleted_at is null
  ) then
    raise exception 'Only an archived unit can be permanently deleted';
  end if;

  delete from public.checkouts where unit_id = any(p_ids);
  delete from public.numbered_units where id = any(p_ids) and deleted_at is not null;
end;
$$;

grant execute on function public.hard_delete_numbered_units(uuid[]) to authenticated;

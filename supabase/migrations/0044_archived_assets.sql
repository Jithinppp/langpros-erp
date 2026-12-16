-- 0044: Archived assets — list what was soft-deleted and allow a real
-- permanent delete from that list. INV only, through security-definer
-- functions, because the assets policy hides deleted rows from normal
-- queries on purpose.

create or replace function public.list_archived_assets()
returns table (
  id uuid,
  asset_tag text,
  name text,
  kind public.asset_kind,
  status public.asset_status,
  serial_number text,
  purchase_cost numeric,
  deleted_at timestamptz,
  model_name text,
  category_name text,
  location_name text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    a.id,
    a.asset_tag,
    a.name,
    a.kind,
    a.status,
    a.serial_number,
    a.purchase_cost,
    a.deleted_at,
    m.name,
    c.name,
    l.name
  from public.assets a
  left join public.models m on m.id = a.model_id
  left join public.categories c on c.id = m.category_id
  left join public.locations l on l.id = a.location_id
  where a.deleted_at is not null
    and coalesce(public.is_inv(), false)
  order by a.deleted_at desc;
$$;

grant execute on function public.list_archived_assets() to authenticated;

-- A permanent delete is only allowed on an already archived row, so a live
-- asset still has to go through the soft delete (which frees kits, gear
-- lines and maintenance) first.
create or replace function public.hard_delete_asset(p_asset uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not coalesce(public.is_inv(), false) then
    raise exception 'Only the inventory manager can delete assets';
  end if;

  if not exists (
    select 1 from public.assets where id = p_asset and deleted_at is not null
  ) then
    raise exception 'Only an archived asset can be permanently deleted';
  end if;

  -- Soft delete already cleared gear lines, maintenance and kit links; the
  -- remaining restrict FK is checkout history, which goes with the asset.
  delete from public.project_items where asset_id = p_asset;
  delete from public.checkouts where asset_id = p_asset;
  delete from public.assets where id = p_asset and deleted_at is not null;
end;
$$;

grant execute on function public.hard_delete_asset(uuid) to authenticated;

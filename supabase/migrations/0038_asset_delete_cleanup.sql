-- Deleting an asset left its maintenance schedule and records behind, so the
-- dashboard and maintenance page kept counting "due" work for an asset that no
-- longer exists (with a blank name and no way to clear it). Remove both with
-- the asset, the same way its gear lines are removed.
create or replace function public.soft_delete_asset(p_asset uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kind text;
  v_removed integer;
begin
  if not coalesce(public.is_inv(), false) then
    raise exception 'Only the inventory manager can delete assets';
  end if;

  select kind into v_kind from public.assets
   where id = p_asset and deleted_at is null;
  if v_kind is null then
    raise exception 'Asset not found or already deleted';
  end if;

  if exists (
    select 1 from public.checkouts c
      join public.assets a on a.id = c.asset_id
     where c.checked_in_at is null
       and (a.id = p_asset or a.parent_kit_id = p_asset)
  ) then
    raise exception 'Check the asset back in before deleting it';
  end if;

  -- Off every live project gear list first, so nothing points at a ghost.
  delete from public.project_items where asset_id = p_asset;
  get diagnostics v_removed = row_count;

  -- Maintenance belongs to the asset; nothing else can reach these rows.
  delete from public.maintenance_records where asset_id = p_asset;
  delete from public.maintenance_schedules where asset_id = p_asset;

  -- A deleted kit releases its contents: the pieces become standalone stock
  -- again instead of living in a box that no longer exists.
  if v_kind = 'kit' then
    update public.assets set parent_kit_id = null
     where parent_kit_id = p_asset and deleted_at is null;
  end if;

  update public.assets set deleted_at = now() where id = p_asset;

  return v_removed;
end;
$$;

grant execute on function public.soft_delete_asset(uuid) to authenticated;

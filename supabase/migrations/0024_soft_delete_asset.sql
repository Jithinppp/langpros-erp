-- Asset soft delete goes through a security-definer door, like the scan
-- functions and the project delete: the stamping update runs as the table
-- owner, and deleting an asset removes it from every project gear list and
-- frees a deleted kit's contents back into standalone stock.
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

  -- Off every live project gear list first, so nothing points at a ghost.
  delete from public.project_items where asset_id = p_asset;
  get diagnostics v_removed = row_count;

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

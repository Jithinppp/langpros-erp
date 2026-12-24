-- Kits become first-class containers (category + name) holding serialized
-- assets, instead of assets with kind='kit'. A kit has no status, stock or
-- checkout of its own; its assets stay real inventory assets.
-- Existing kit-as-asset rows are cleared (fresh start) before the old
-- parent_kit_id relation is removed.

create table public.kits (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete restrict,
  name text not null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index kits_category_idx on public.kits(category_id);

alter table public.kits enable row level security;
create policy kits_inv_all on public.kits
  for all using (public.is_inv()) with check (public.is_inv());
create policy kits_read on public.kits
  for select using (auth.role() = 'authenticated');

create trigger trg_log_kits
  after insert or update or delete on public.kits
  for each row execute function public.log();

create table public.kit_items (
  kit_id uuid not null references public.kits(id) on delete cascade,
  asset_id uuid not null references public.assets(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (kit_id, asset_id),
  unique (asset_id)
);

create index kit_items_asset_idx on public.kit_items(asset_id);

alter table public.kit_items enable row level security;
create policy kit_items_inv_all on public.kit_items
  for all using (public.is_inv()) with check (public.is_inv());
create policy kit_items_read on public.kit_items
  for select using (auth.role() = 'authenticated');

create trigger trg_log_kit_items
  after insert or update or delete on public.kit_items
  for each row execute function public.log();

-- Project lines are the real child assets; kit_id only groups them for
-- display/removal as one kit. Deleting a kit definition keeps the lines.
alter table public.project_items
  add column kit_id uuid references public.kits(id) on delete set null;
create index project_items_kit_idx on public.project_items(kit_id);

-- Fresh start: remove the old kit-as-asset rows and their links.
delete from public.checkouts
 where asset_id in (select id from public.assets where kind = 'kit');
delete from public.project_items
 where asset_id in (select id from public.assets where kind = 'kit');
update public.assets
   set parent_kit_id = null
 where parent_kit_id in (select id from public.assets where kind = 'kit');
delete from public.assets where kind = 'kit';

drop trigger if exists trg_assets_no_kit_cycle on public.assets;
drop function if exists public.prevent_kit_cycle();
alter table public.assets drop constraint if exists assets_bulk_no_kit;
drop index if exists idx_assets_parent_kit;
alter table public.assets drop column parent_kit_id;

-- Recreate the asset write doors without the removed parent_kit relation.
create or replace function public.checkout_asset(
  p_asset uuid,
  p_condition public.condition,
  p_notes text,
  p_project uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if not coalesce(public.is_tech(), false) and not coalesce(public.is_inv(), false) then
    raise exception 'Only technicians can check out assets';
  end if;

  if p_project is not null then
    if not public.is_assigned(p_project) then
      raise exception 'You are not assigned to this project';
    end if;
    if exists (
      select 1 from public.projects
       where id = p_project and status in ('completed', 'cancelled')
    ) then
      raise exception 'That project is completed or cancelled';
    end if;
    if not exists (
      select 1 from public.project_items pi
       where pi.project_id = p_project
         and pi.asset_id = p_asset
    ) then
      raise exception 'That asset is not on this project''s gear list';
    end if;
  end if;

  update public.assets
     set status = 'checked_out', updated_at = now()
   where id = p_asset and deleted_at is null and status = 'available'
  returning id into v_id;

  if v_id is null then
    raise exception 'Asset is not available for checkout';
  end if;

  insert into public.checkouts (asset_id, project_id, user_id, checked_out_at, condition_out, notes)
  values (p_asset, p_project, auth.uid(), now(), coalesce(p_condition, 'good'), nullif(p_notes, ''))
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.soft_delete_asset(p_asset uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_removed integer;
begin
  if not coalesce(public.is_inv(), false) then
    raise exception 'Only the inventory manager can delete assets';
  end if;

  if not exists (
    select 1 from public.assets where id = p_asset and deleted_at is null
  ) then
    raise exception 'Asset not found or already deleted';
  end if;

  if exists (
    select 1 from public.checkouts
     where asset_id = p_asset and checked_in_at is null
  ) then
    raise exception 'Check the asset back in before deleting it';
  end if;

  -- Off every live project gear list and out of its kit first.
  delete from public.project_items where asset_id = p_asset;
  get diagnostics v_removed = row_count;
  delete from public.kit_items where asset_id = p_asset;
  delete from public.maintenance_records where asset_id = p_asset;
  delete from public.maintenance_schedules where asset_id = p_asset;

  update public.assets set deleted_at = now() where id = p_asset;
  return v_removed;
end;
$$;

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

  delete from public.project_items where asset_id = p_asset;
  delete from public.kit_items where asset_id = p_asset;
  delete from public.checkouts where asset_id = p_asset;
  delete from public.assets where id = p_asset and deleted_at is not null;
end;
$$;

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
  delete from public.kit_items where asset_id = any(p_ids);
  delete from public.checkouts where asset_id = any(p_ids);
  delete from public.assets where id = any(p_ids) and deleted_at is not null;
end;
$$;

grant execute on function public.checkout_asset(uuid, public.condition, text, uuid) to authenticated;
grant execute on function public.soft_delete_asset(uuid) to authenticated;
grant execute on function public.hard_delete_asset(uuid) to authenticated;
grant execute on function public.hard_delete_assets(uuid[]) to authenticated;

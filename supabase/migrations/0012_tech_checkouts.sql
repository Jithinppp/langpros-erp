-- Technicians check assets in and out. They never touch the tables directly:
-- two SECURITY DEFINER functions are the only doors, so the assets table
-- stays INV-only at the policy level.

create or replace function public.is_tech()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'TECH');
$$;

create policy assets_tech_read on public.assets
  for select using (public.is_tech() and deleted_at is null);

create policy checkouts_tech_read on public.checkouts
  for select using (user_id = auth.uid());

create or replace function public.checkout_asset(p_asset uuid, p_condition public.condition, p_notes text)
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

  update public.assets
     set status = 'checked_out', updated_at = now()
   where id = p_asset and deleted_at is null and status = 'available'
  returning id into v_id;

  if v_id is null then
    raise exception 'Asset is not available for checkout';
  end if;

  insert into public.checkouts (asset_id, user_id, checked_out_at, condition_out, notes)
  values (p_asset, auth.uid(), now(), coalesce(p_condition, 'good'), nullif(p_notes, ''))
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.checkin_asset(p_checkout uuid, p_condition public.condition, p_notes text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_asset uuid;
begin
  update public.checkouts
     set checked_in_at = now(),
         condition_in = coalesce(p_condition, 'good'),
         notes = concat_ws(' | ', notes, nullif(p_notes, ''))
   where id = p_checkout and checked_in_at is null and user_id = auth.uid()
  returning asset_id into v_asset;

  if v_asset is null then
    raise exception 'Checkout not found or already checked in';
  end if;

  update public.assets
     set status = 'available', updated_at = now()
   where id = v_asset;

  return v_asset;
end;
$$;

grant execute on function public.checkout_asset(uuid, public.condition, text) to authenticated;
grant execute on function public.checkin_asset(uuid, public.condition, text) to authenticated;

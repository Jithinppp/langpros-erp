-- Kits get their own scan code + QR label, and scanning a kit checks its
-- project assets out or in as one atomic batch. Kit membership on a project is
-- the project_items snapshot (each line carries kit_id); the kit itself stays
-- a virtual container, so every member asset keeps its own checkout record.

create sequence public.kit_code_seq start 1;

alter table public.kits add column if not exists code text;

update public.kits
   set code = 'KIT-' || lpad(nextval('public.kit_code_seq')::text, 5, '0')
 where code is null;

alter table public.kits alter column code set not null;
alter table public.kits drop constraint if exists kits_code_key;
alter table public.kits add constraint kits_code_key unique (code);

create or replace function public.assign_kit_code()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.code is null or btrim(new.code) = '' then
    new.code := 'KIT-' || lpad(nextval('public.kit_code_seq')::text, 5, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_assign_kit_code on public.kits;
create trigger trg_assign_kit_code
  before insert on public.kits
  for each row execute function public.assign_kit_code();

create or replace function public.checkout_kit(p_kit uuid, p_project uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_assets uuid[];
  v_unavailable text;
  v_count integer;
begin
  if not coalesce(public.is_tech(), false) and not coalesce(public.is_inv(), false) then
    raise exception 'Only technicians can check out kit gear';
  end if;
  if p_kit is null or p_project is null then
    raise exception 'Kit not found';
  end if;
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
       and pi.kit_id = p_kit
       and pi.asset_id is not null
  ) then
    raise exception 'That kit is not on this project''s gear list';
  end if;

  if exists (
    select 1
      from public.checkouts c
      join public.project_items pi on pi.asset_id = c.asset_id
     where c.project_id = p_project
       and pi.project_id = p_project
       and pi.kit_id = p_kit
       and c.checked_in_at is null
  ) then
    raise exception 'That kit still has assets out on this project';
  end if;

  with kit_assets as (
    select distinct pi.asset_id
      from public.project_items pi
     where pi.project_id = p_project
       and pi.kit_id = p_kit
       and pi.asset_id is not null
  ), returned as (
    select distinct c.asset_id
      from public.checkouts c
      join kit_assets ka on ka.asset_id = c.asset_id
     where c.project_id = p_project
       and c.checked_in_at is not null
  ), candidates as (
    select ka.asset_id
      from kit_assets ka
     where not exists (
       select 1 from returned r where r.asset_id = ka.asset_id
     )
  )
  select array_agg(asset_id) into v_assets from candidates;

  if coalesce(array_length(v_assets, 1), 0) = 0 then
    raise exception 'That kit was already returned on this project';
  end if;

  select coalesce(a.asset_tag, a.name, 'An asset')
    into v_unavailable
    from public.assets a
   where a.id = any(v_assets)
     and (a.deleted_at is not null or a.status <> 'available')
   limit 1;
  if v_unavailable is not null then
    raise exception '% is not available for checkout', v_unavailable;
  end if;

  insert into public.checkouts (asset_id, project_id, user_id, checked_out_at, condition_out)
  select a.id, p_project, auth.uid(), now(), 'good'::public.condition
    from public.assets a
   where a.id = any(v_assets);

  update public.assets
     set status = 'checked_out', updated_at = now()
   where id = any(v_assets)
     and status = 'available'
     and deleted_at is null;

  get diagnostics v_count = row_count;
  return coalesce(v_count, 0);
end;
$$;

create or replace function public.checkin_kit(p_kit uuid, p_project uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_assets uuid[];
  v_count integer;
begin
  if not coalesce(public.is_tech(), false) and not coalesce(public.is_inv(), false) then
    raise exception 'Only technicians can check in kit gear';
  end if;
  if p_kit is null or p_project is null then
    raise exception 'Kit not found';
  end if;
  if not public.is_assigned(p_project) then
    raise exception 'You are not assigned to this project';
  end if;

  with closed as (
    update public.checkouts c
       set checked_in_at = now(),
           condition_in = 'good'::public.condition
     where c.project_id = p_project
       and c.checked_in_at is null
       and c.asset_id in (
         select pi.asset_id
           from public.project_items pi
          where pi.project_id = p_project
            and pi.kit_id = p_kit
            and pi.asset_id is not null
       )
    returning c.asset_id
  )
  select array_agg(distinct asset_id) into v_assets from closed;

  v_count := coalesce(array_length(v_assets, 1), 0);
  if v_count > 0 then
    update public.assets
       set status = 'available', updated_at = now()
     where id = any(v_assets)
       and status = 'checked_out';
  end if;

  return v_count;
end;
$$;

revoke all on function public.checkout_kit(uuid, uuid) from public, anon;
revoke all on function public.checkin_kit(uuid, uuid) from public, anon;
grant execute on function public.checkout_kit(uuid, uuid) to authenticated, service_role;
grant execute on function public.checkin_kit(uuid, uuid) to authenticated, service_role;

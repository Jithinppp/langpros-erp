-- Renames the devices objects to match the "Numbered units" label.
-- Data, indexes, policies, grants and FK targets all follow a rename
-- automatically; only the function body needs rewriting because it
-- names the counter table in plain SQL.

alter table public.devices rename to numbered_units;
alter table public.device_counters rename to numbered_unit_counters;

alter index public.devices_model_idx rename to numbered_units_model_idx;

alter table public.numbered_units rename constraint devices_pkey to numbered_units_pkey;
alter table public.numbered_units rename constraint devices_code_key to numbered_units_code_key;
alter table public.numbered_units rename constraint devices_model_id_fkey to numbered_units_model_id_fkey;
alter table public.numbered_units rename constraint devices_location_id_fkey to numbered_units_location_id_fkey;
alter table public.numbered_unit_counters rename constraint device_counters_pkey to numbered_unit_counters_pkey;

alter policy devices_inv_all on public.numbered_units
  rename to numbered_units_inv_all;

-- Rename keeps the oid and grants; the body below only swaps the counter
-- table name and is otherwise identical to 0007's.
alter function public.next_device_numbers(uuid, integer)
  rename to next_numbered_unit_numbers;

create or replace function public.next_numbered_unit_numbers(p_category uuid, p_count integer)
returns bigint[]
language plpgsql
security definer
set search_path = public
as $$
declare
  start_n bigint;
  root_id uuid;
begin
  if p_count is null or p_count < 1 or p_count > 10000 then
    raise exception 'Count must be between 1 and 10000';
  end if;

  -- Codes carry the root category code, so the counter lives on the root too:
  -- otherwise two subcategories under Receivers would each start at 00001.
  with recursive ancestors as (
    select id, parent_id, 1 as depth from public.categories where id = p_category
    union all
    select c.id, c.parent_id, p.depth + 1
      from public.categories c
      join ancestors p on c.id = p.parent_id
     where p.depth < 20
  )
  select id into root_id from ancestors where parent_id is null limit 1;

  if root_id is null then
    raise exception 'Unknown category %', p_category;
  end if;

  insert into public.numbered_unit_counters (category_id, last_number)
  values (root_id, p_count)
  on conflict (category_id)
    do update set last_number = public.numbered_unit_counters.last_number + p_count
  returning last_number into start_n;

  return array(select n from generate_series(start_n - p_count + 1, start_n) n);
end;
$$;

grant execute on function public.next_numbered_unit_numbers(uuid, integer) to authenticated;

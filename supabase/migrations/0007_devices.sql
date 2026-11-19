-- Numbered devices (receivers, tour guides). Their own table so they never
-- appear in the assets list, but they reuse the existing catalog for
-- category/model/make and the category code for their number.

create table public.device_counters (
  category_id uuid primary key references public.categories(id) on delete cascade,
  last_number integer not null default 0
);

create table public.devices (
  id uuid primary key default gen_random_uuid(),
  model_id uuid not null references public.models(id) on delete restrict,
  code text unique not null,
  serial_number text,
  location_id uuid references public.locations(id) on delete restrict,
  status public.asset_status not null default 'available',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index devices_model_idx on public.devices (model_id);

alter table public.devices enable row level security;
create policy devices_inv_all on public.devices
  for all using (public.is_inv()) with check (public.is_inv());

-- Written only by the function below; no policies means no direct access.
alter table public.device_counters enable row level security;

create or replace function public.next_device_numbers(p_category uuid, p_count integer)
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

  insert into public.device_counters (category_id, last_number)
  values (root_id, p_count)
  on conflict (category_id)
    do update set last_number = public.device_counters.last_number + p_count
  returning last_number into start_n;

  return array(select n from generate_series(start_n - p_count + 1, start_n) n);
end;
$$;

grant execute on function public.next_device_numbers(uuid, integer) to authenticated;

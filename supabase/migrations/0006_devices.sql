-- Devices: individually numbered gear that is not part of the asset inventory
-- (IR receivers, tour guides). Codes are CATEGORYCODE-MODELCODE-00001, numbered
-- per model. Asset tags are unaffected: models.code is read only here.

alter table public.models
  add column code text,
  add column last_device_number int not null default 0;

create unique index models_category_code_key
  on public.models (category_id, upper(code))
  where code is not null;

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

create index idx_devices_model on public.devices(model_id);
create index idx_devices_serial on public.devices(upper(serial_number));

create trigger trg_devices_updated before update on public.devices
  for each row execute function public.set_updated_at();

alter table public.devices enable row level security;

create policy devices_inv_all on public.devices
  for all using (public.is_inv()) with check (public.is_inv());

-- Allocates p_count codes for a model and returns the LAST number allocated;
-- the caller derives the start as last - p_count + 1. Atomic on the model row.
create or replace function public.next_device_numbers(p_model uuid, p_count int)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_last bigint;
begin
  if p_count < 1 or p_count > 5000 then
    raise exception 'Count must be between 1 and 5000';
  end if;
  if not public.is_inv() then
    raise exception 'Not permitted';
  end if;

  update public.models
     set last_device_number = last_device_number + p_count
   where id = p_model
  returning last_device_number into v_last;

  if v_last is null then
    raise exception 'Unknown model';
  end if;

  return v_last;
end;
$$;

grant execute on function public.next_device_numbers(uuid, int) to authenticated;

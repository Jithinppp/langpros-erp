-- 0035: Add a home location to flight cases so a case can be tracked
-- wherever it lives in the warehouse.

alter table public.unit_cases
  add column if not exists location_id uuid references public.locations(id) on delete set null;

create index if not exists unit_cases_location_idx
  on public.unit_cases(location_id);

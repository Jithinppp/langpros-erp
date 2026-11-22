-- Client contact depth, event dates, gmap links and reusable venues.
alter table public.clients
  add column phones text,
  add column website text;
-- Carry any old single phone into the multi-phone column.
update public.clients set phones = phone
 where phones is null and phone is not null;

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text,
  gmap_url text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.venues enable row level security;
create policy venues_pm_all on public.venues
  for all using (public.is_pm()) with check (public.is_pm());
create policy venues_read on public.venues
  for select using (auth.role() = 'authenticated');

create trigger trg_log_venues after insert or update or delete on public.venues
  for each row execute function public.log();

alter table public.projects
  add column event_date date,
  add column gmap_url text,
  add column venue_id uuid references public.venues(id) on delete set null;

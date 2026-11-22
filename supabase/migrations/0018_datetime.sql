-- Event and load dates become local datetimes: gear goes in at 14:00, not
-- "sometime on the 28th". Naive timestamps on purpose — one venue, one
-- timezone, no conversion games.
alter table public.projects
  alter column event_start_date type timestamp,
  alter column event_end_date type timestamp,
  alter column load_in_date type timestamp,
  alter column load_out_date type timestamp;

-- The event gets a start and an end date; the single event_date carries
-- over into both (a one-day show has both on the same day).
alter table public.projects
  add column event_start_date date,
  add column event_end_date date;

update public.projects
   set event_start_date = event_date, event_end_date = event_date
 where event_date is not null;

alter table public.projects drop column event_date;

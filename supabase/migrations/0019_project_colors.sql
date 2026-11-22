-- Each project carries a colour for the calendar. Null falls back to a
-- status-based colour; createProject auto-assigns from a rotating palette.
alter table public.projects add column color text;

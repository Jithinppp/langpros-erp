-- Project types gain a description; venues gain the industry safety and
-- contact details: access passes, PPE requirements, and who to call.
alter table public.project_types add column description text;

alter table public.venues
  add column passes_required boolean not null default false,
  add column ppe_required boolean not null default false,
  add column contact text,
  add column phone text;

-- project_assignments broke the Log trigger: public.log() reads new.id, and
-- this table was the only one without a single id primary key. Give it an
-- id (the trigger's assumption for every table) and keep the pair unique.
alter table public.project_assignments drop constraint project_assignments_pkey;
alter table public.project_assignments
  add column id uuid primary key default gen_random_uuid();
alter table public.project_assignments
  add constraint project_assignments_pair_key unique (project_id, user_id);

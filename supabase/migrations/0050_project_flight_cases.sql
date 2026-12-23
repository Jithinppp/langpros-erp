-- Book a flight case on a project like an asset: one project_items line points
-- at the case, and the project's numbered-unit counts are derived from the
-- units currently inside that case. Numbered units are never copied or moved
-- out of inventory.

alter table public.project_items
  add column case_id uuid references public.unit_cases(id) on delete restrict;

alter table public.project_items drop constraint project_items_one_target;
alter table public.project_items
  add constraint project_items_one_target check (
    ((asset_id is not null)::int
      + (model_id is not null)::int
      + (case_id is not null)::int) = 1
  );

create index project_items_case_idx on public.project_items(case_id);
create unique index project_items_project_case_uidx
  on public.project_items(project_id, case_id)
  where case_id is not null;

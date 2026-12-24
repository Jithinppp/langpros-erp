-- Faster audit/log page paging and open-checkout lookups.
create index if not exists logs_created_idx
  on public.logs (created_at desc, id);
create index if not exists logs_entity_created_idx
  on public.logs (entity, created_at desc, id);
create index if not exists checkouts_project_open_idx
  on public.checkouts (project_id)
  where checked_in_at is null;

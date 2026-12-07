-- A model can be tracked as numbered units (one row per physical item) or
-- not (bulk stock, serialized items). The pickers for numbered units and
-- cases show only ticked models.
alter table public.models
  add column if not exists is_numbered boolean not null default false;

-- If the earlier draft of this flag was applied, drop it; "is_numbered" is
-- the source of truth now.
alter table public.models
  drop column if exists is_bulk;

-- Existing catalog: a model that already has numbered units is numbered.
update public.models m
   set is_numbered = true
 where exists (
   select 1 from public.numbered_units u
    where u.model_id = m.id and u.deleted_at is null
 );

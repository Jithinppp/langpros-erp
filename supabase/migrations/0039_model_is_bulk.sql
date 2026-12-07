-- Models are either bulk stock or individually tracked. A boolean is enough
-- for the pickers: bulk models leave the numbered-unit and case lists, and
-- non-bulk models leave the bulk-stock picker.
alter table public.models
  add column if not exists is_bulk boolean not null default false;

-- Existing catalog: a model used only by bulk assets is bulk. A model that is
-- used any other way (numbered units, serialized items, kits) stays non-bulk,
-- so the guess never hides gear; change it by hand if needed.
update public.models m
   set is_bulk = true
 where exists (
   select 1 from public.assets a
    where a.model_id = m.id and a.kind = 'bulk' and a.deleted_at is null
 )
   and not exists (
   select 1 from public.assets a
    where a.model_id = m.id and a.kind <> 'bulk' and a.deleted_at is null
 )
   and not exists (
   select 1 from public.numbered_units u
    where u.model_id = m.id and u.deleted_at is null
 );

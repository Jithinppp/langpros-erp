-- The shared audit trigger reads new.id/old.id, so kit_items needs its own id
-- column. Without it every insert failed with "record new has no field id".
alter table public.kit_items
  add column id uuid not null default gen_random_uuid();

alter table public.kit_items drop constraint if exists kit_items_pkey;
alter table public.kit_items add primary key (id);
alter table public.kit_items
  add constraint kit_items_kit_asset_key unique (kit_id, asset_id);

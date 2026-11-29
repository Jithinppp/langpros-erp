-- cleanup_catalog.sql
-- WARNING: destructive. Removes ALL inventory/catalog data so you can re-seed
-- from warehouse_dubai_seed.sql. Run in Supabase SQL editor (as a privileged
-- role). Wrapped in a transaction; review before committing.
--
-- Order matters because of on-delete-restrict FKs: children first.

begin;

-- 1. Checkouts (reference assets, units, models) -- loses scan history
delete from public.checkouts;

-- 2. Project gear lines (reference assets, models)
delete from public.project_items;

-- 3. Asset photos / maintenance (cascade on asset, but delete explicitly for clarity)
delete from public.asset_images;
delete from public.maintenance_records;
delete from public.maintenance_schedules;

-- 4. Sub-rented inventory (references models, suppliers)
delete from public.subrent_inventory;

-- 5. Numbered units (references models, locations, cases)
delete from public.numbered_units;

-- 6. Flight cases (references locations)
delete from public.unit_cases;

-- 7. Assets -- includes soft-deleted rows (deleted_at is not null)
delete from public.assets;

-- 8. Models (references categories)
delete from public.models;

-- 9. Categories (self-referencing parent_id; delete children first)
delete from public.categories where parent_id is not null;
delete from public.categories;

-- 10. Suppliers and locations (optional -- comment out to keep)
delete from public.suppliers;
delete from public.locations where parent_id is not null;
delete from public.locations;

commit;
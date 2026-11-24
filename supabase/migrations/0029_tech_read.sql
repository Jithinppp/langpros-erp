-- TECH's read-only gear views: maintenance and photo rows. Every other read
-- policy TECH needs already exists (0001 reference data, 0012 assets,
-- 0013 numbered units, cases and gear lines).
create policy maintenance_schedules_read on public.maintenance_schedules
  for select using (auth.role() = 'authenticated');
create policy maintenance_records_read on public.maintenance_records
  for select using (auth.role() = 'authenticated');
create policy asset_images_read on public.asset_images
  for select using (auth.role() = 'authenticated');

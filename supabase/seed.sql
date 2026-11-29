-- LangPros ERP — seed data (representative AV shop)
-- Run after 0001_schema.sql. Safe to run via Supabase SQL editor as postgres
-- (RLS bypassed for the service/postgres role).

-- ---------------------------------------------------------------------------
-- Categories (self-referencing; `code` drives asset-tag prefixes)
-- ---------------------------------------------------------------------------
insert into public.categories (name, code) values
  ('Audio', 'AUD'),
  ('Video', 'VID'),
  ('Lighting', 'LGT'),
  ('Power', 'PWR'),
  ('Cables', 'CBL');

insert into public.categories (parent_id, name, code) values
  ((select id from public.categories where code = 'AUD'), 'Microphones', 'MIC'),
  ((select id from public.categories where code = 'AUD'), 'Consoles', 'CON'),
  ((select id from public.categories where code = 'VID'), 'Cameras', 'CAM'),
  ((select id from public.categories where code = 'CBL'), 'XLR', 'XLR');

insert into public.categories (parent_id, name, code) values
  ((select id from public.categories where code = 'MIC'), 'Handheld', 'HND');

-- ---------------------------------------------------------------------------
-- Models
-- ---------------------------------------------------------------------------
insert into public.models (category_id, name, make, weight_kg, dimensions, replacement_cost) values
  ((select id from public.categories where code = 'HND'), 'ULXD2 Handheld Transmitter', 'Shure', 0.34, '256 x 51 mm', 549.00),
  ((select id from public.categories where code = 'CON'), 'QL1 Digital Mixer', 'Yamaha', 14.6, '468 x 562 x 198 mm', 9500.00),
  ((select id from public.categories where code = 'XLR'), 'XLR Cable 3m', 'Neutrik', 0.2, '3000 mm', 25.00);

-- ---------------------------------------------------------------------------
-- Locations (nested: Warehouse > Rack 1 > Cabin 2)
-- ---------------------------------------------------------------------------
insert into public.locations (name) values ('Warehouse');
insert into public.locations (parent_id, name) values
  ((select id from public.locations where name = 'Warehouse'), 'Rack 1');
insert into public.locations (parent_id, name) values
  ((select id from public.locations where name = 'Rack 1'), 'Cabin 2');
insert into public.locations (name) values ('Truck 1');

-- ---------------------------------------------------------------------------
-- Assets
-- ---------------------------------------------------------------------------
-- Serialized asset (handheld mic)
-- `vendor` became `supplier_id` in 0025; seed only the columns 0001 defines so
-- this file runs on a fresh schema as well as a migrated one.
insert into public.assets (model_id, kind, name, asset_tag, serial_number, status, condition, ownership, location_id, invoice_no, case_number, purchase_date, purchase_cost, warranty_until)
values (
  (select id from public.models where name = 'ULXD2 Handheld Transmitter'),
  'serialized', 'ULXD2 #1', 'AUD-00001', 'ULXD2-ABC123',
  'available', 'good', 'owned',
  (select id from public.locations where name = 'Cabin 2'),
  'INV-2024-001', 'CASE-114', '2024-03-15', 549.00, '2027-03-15'
);

-- Bulk asset (XLR cables)
insert into public.assets (model_id, kind, name, quantity, min_stock, status, condition, ownership, location_id)
values (
  (select id from public.models where name = 'XLR Cable 3m'),
  'bulk', 'XLR Cables', 25, 5, 'available', 'good', 'owned',
  (select id from public.locations where name = 'Cabin 2')
);

-- Kit (wireless mic kit)
insert into public.assets (model_id, kind, name, asset_tag, status, condition, ownership, location_id)
values (
  (select id from public.models where name = 'ULXD2 Handheld Transmitter'),
  'kit', 'Wireless Mic Kit A', 'KIT-00001', 'available', 'good', 'owned',
  (select id from public.locations where name = 'Rack 1')
);

-- Put the serialized mic inside the kit (still individually visible)
update public.assets
  set parent_kit_id = (select id from public.assets where asset_tag = 'KIT-00001'),
      location_id = null
  where asset_tag = 'AUD-00001';

-- ---------------------------------------------------------------------------
-- Maintenance (recurring schedule on the mic)
-- ---------------------------------------------------------------------------
insert into public.maintenance_schedules (asset_id, name, type, frequency, interval, next_due_date)
values (
  (select id from public.assets where asset_tag = 'AUD-00001'),
  'Battery check', 'inspection', 'monthly', 1, date '2026-12-01'
);

-- ---------------------------------------------------------------------------
-- Project types (PM can add more at runtime)
-- ---------------------------------------------------------------------------
insert into public.project_types (name, code) values
  ('Simultaneous Interpretation', 'SI'),
  ('Remote Simultaneous Interpretation', 'RSI'),
  ('Dry Hire', 'DRYHIRE'),
  ('AV Equipment', 'AV');

-- ---------------------------------------------------------------------------
-- Bump the tag sequence past the seeded tags so future generated tags do not collide.
-- ---------------------------------------------------------------------------
select setval('asset_tag_seq', 1000, false);

-- NOTE: `profiles` requires a matching row in auth.users. After creating an INV
-- user (Supabase dashboard -> Authentication -> Users, or the sign-up API), run:
--   insert into public.profiles (id, full_name, role)
--   values ('<auth-user-uuid>', 'Your Name', 'INV');

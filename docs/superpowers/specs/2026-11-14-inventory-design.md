# LangPros ERP — Inventory System Design

**Date:** 2026-11-14
**Status:** Approved

## Intent / Why

A single system for an AV company to track what gear it owns, where it is,
and whether it is maintained — built for three roles, shipped INV-first.

- **INV** (inventory manager): dashboard, equipment CRUD, catalog, kits,
  locations, maintenance.
- **PM** (project manager, later): create projects, assign equipment,
  double-booking protection.
- **TECH** (technician, later): see the project, check out / check in gear.
  Mobile app (React Native) later, reusing the same Supabase backend + RLS.

## Goals

- INV login + dashboard (counts, low stock, due maintenance).
- Full equipment CRUD: serialized, bulk, kits.
- Catalog: categories → subcategories → models.
- Nested locations (warehouse → rack → shelf).
- Maintenance: recurring schedules + ad-hoc records, electrical safety tests.
- Multiple images per asset (Supabase Storage).
- Sub-rental / client-owned gear tracking.
- Audit trail of every change.
- Role-based access via Supabase RLS.

## Non-goals (this build)

- PM project creation UI, TECH checkout UI, mobile app. Schema-ready only.
- Reusable "standard kit" templates.
- Reports UI (utilization, overdue returns). Listed as future.

## Anti-goals

- Do not re-key the schema later (design full schema now).
- Do not force per-location bulk counts (one total per item).
- Do not make project types an enum (PM can add types at runtime).

## Constraints

- Next.js (App Router, TypeScript, Tailwind) + Supabase (Postgres, Auth,
  Storage, RLS).
- React Native later reuses the same backend and RLS rules.
- Schema is versioned via Supabase migrations.
- Must-have fields are real typed columns; ad-hoc/future fields go in
  `custom_fields jsonb`.

## Enums

```
role          : INV | PM | TECH
asset_kind    : serialized | bulk | kit
ownership     : owned | subrental | client
asset_status  : available | checked_out | in_repair | retired
condition     : excellent | good | fair | poor
maint_type    : repair | service | inspection | safety_test
frequency     : daily | weekly | monthly | quarterly | yearly
project_status: draft | confirmed | prep | on_site | completed | cancelled
```

Note: `project_types` is a **table**, not an enum — PM creates types at
runtime (SI, RSI, dryhire, AV, ...).

## Schema

```
categories            (id, parent_id NULL, name)
models                (id, category_id, name, make, description, specs jsonb,
                       weight_kg, dimensions, image_url, manual_url,
                       replacement_cost, custom_fields jsonb)

assets                (id, model_id, kind, name, asset_tag UNIQUE, serial_number,
                       quantity, min_stock, status, condition, ownership,
                       location_id, parent_kit_id,
                       purchase_date, purchase_cost, vendor, invoice_no,
                       case_number, warranty_until, notes, custom_fields jsonb)
asset_images          (id, asset_id, storage_path, is_primary, sort_order)

locations             (id, parent_id NULL, name)

project_types         (id, name, code)
projects              (id, job_id UNIQUE, project_type_id, client, event_name,
                       load_in_date, load_out_date, venue, hall_name,
                       address, city, postcode, lat, lng,
                       status, notes, created_by)
project_items         (id, project_id, asset_id, quantity, notes)
checkouts             (id, asset_id, project_id, user_id,
                       checked_out_at, checked_in_at, condition_out, condition_in, notes)

maintenance_schedules (id, asset_id, name, type, frequency, interval,
                       last_done_date, next_due_date, notes)
maintenance_records   (id, asset_id, schedule_id NULL, type, date, cost,
                       performed_by, description)

audit_logs            (id, actor_id, action, entity, entity_id,
                       before jsonb, after jsonb, created_at)

profiles              (id -> auth.users, full_name, role)
```

## Decisions

- **`kind`** on assets: serialized + kits carry unique `asset_tag` +
  `serial_number`; bulk carries `quantity` only.
- **Asset tag format:** `{CATEGORY_CODE}-{NNNNN}` (e.g. `AUD-00012`,
  `KIT-00007`). Globally unique, printable as QR.
- **Weight/dimensions/specs live on `models`** (shared by all units);
  `invoice_no`, `case_number`, purchase/cost/vendor/warranty, `notes` live
  on `assets` (per unit).
- **Kits are just assets** (`kind='kit'`); contents are rows with
  `parent_kit_id`. Children remain individually visible; kits nest for free.
  Dismantle = clear children's `parent_kit_id` + mark kit `retired`.
- **`ownership`:** `owned` = ours; `subrental` = borrowed; `client` = a
  client's gear in our care. Dry hire is a project *type*, not an ownership
  state — dry-hired gear is still `owned`.
- **Low stock:** `min_stock` on bulk assets; flag `quantity <= min_stock`.
- **Maintenance:** `maintenance_schedules` (recurring plan, `next_due_date`)
  vs `maintenance_records` (logged events). Logging against a schedule
  advances `last_done_date`/`next_due_date` (next = date + interval).
  Ad-hoc records have `schedule_id NULL`.
- **Double-booking:** app-level check on the `load_in → load_out` window.
  Serialized assets and kits are exclusive (one overlapping project); bulk
  assets check quantity (sum of reserved across overlapping projects +
  request <= quantity on hand). Kits reserve their contents too.
- **Audit trail:** `audit_logs` records actor, action, entity, before/after
  on every create/edit/delete/move/count-change.

## Future (recorded, not built)

- PM project creation UI, TECH checkout + mobile app.
- Reusable standard-kit templates.
- Reports (utilization, overdue returns, low stock, maintenance due).
- Stocktake (bulk count correction).
- `quarantined` / `needs_attention` statuses.

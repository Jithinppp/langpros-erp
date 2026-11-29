# CSV Import / Export (Assets) — Design

**Status:** Draft (awaiting approval)
**Date:** 2026-11-17
**Slice:** 1 of 5 (CSV → stock adjustments → filters + batch labels → archive → projects)

## Why

A shop migrating from a spreadsheet has years of rows they will not retype. Without a
safe import and a matching export, the app is a demo, not a replacement. Export also gives
them a backup and a file to hand to accounts.

## Goals

- Import assets from one flat CSV, creating missing categories, models and locations by name.
- Round-trip: a file exported from the app can be imported back unchanged.
- Per-row error report; valid rows import even when some rows fail.
- Export every asset to CSV.

## Non-goals

- No multi-sheet import of models/locations separately (that is a later slice if needed).
- No import of photos, maintenance records, projects, or custom fields.
- No undo/transactional rollback of a partial import (report + re-import covers it).

## Approach (chosen: A)

Assets-only flat sheet. Match by `asset_tag`; an existing tag is **updated**, a new tag is
**inserted**. `bulk` rows carry no tag and are always inserted. Missing category / model /
location names are created on the fly.

Rejected: strict-ref import (too much pre-work for a migration) and multi-sheet import
(overkill for a first migration).

## CSV columns

`asset_tag, kind, name, category, model, make, serial_number, quantity, min_stock,
status, condition, ownership, location, parent_kit, purchase_date, purchase_cost,
vendor, invoice_no, case_number, warranty_until, notes`

- `kind` defaults to `serialized`; allowed `serialized | bulk | kit`.
- `status` defaults to `available`; `condition` to `good`; `ownership` to `owned`.
- `category`, `model`, `location`, `parent_kit` are **names/tags**, not ids.
- Blank `asset_tag` on a serialized/kit row gets one generated (same `next_asset_tag` RPC).
- `quantity`/`min_stock` only meaningful for `bulk`; serialized/kit force `1`/`0`.

## Import flow

1. `/inv/assets` header gets **Import CSV** (file picker) and **Export CSV** buttons.
2. Import posts the file to a server action which parses, validates and writes row by row.
3. Result panel shows counts: created, updated, failed, plus a list of `row N: message`
   errors. A **Download errors CSV** link is offered when rows failed.
4. Validation reuses `lib/validate.ts` (lengths, enums, dates, numbers). Enum/case typos are
   lowercased and trimmed before validating.

## Export flow

- `GET /inv/assets/export` returns `text/csv` with `Content-Disposition: attachment` and the
  exact column order above. Kits export one row each; kit children export their own row with
  `parent_kit` set to the kit's tag.

## Data / security

- No migration needed; all columns already exist.
- Server action scoped to role `INV` by existing RLS (import runs as the signed-in user).
- File size cap 2 MB and 5,000 rows; larger files are rejected with a clear message.

## Open questions

None — overwrite-on-match was chosen explicitly.

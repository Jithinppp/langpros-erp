# Numbered devices — design (separate table, own catalog)

Date: 2026-11-18
Status: awaiting approval
Supersedes: 2026-11-18-devices-module-design.md, 2026-11-18-numbered-devices-design.md

## Intent

10,000 Bosch IR receivers and ~1,000 Televic tour-guide units need a unique,
human-readable number and a QR/barcode sticker each. The borrower workflow
(name + phone + which unit) already lives in a separate receiver-tracker app;
this module owns identity only: category → model → unit code, plus the sticker.

These units must not appear in the Assets page, which is for the gear the team
uses daily.

## Goals

- A **Devices** tab of its own, with its own category/model catalog.
- Inventory manager adds a category (`Bosch`, code `BSH`) and a model
  (`LBB08 8 channel`, code `LBB08`) once, then batch-adds units under it.
- Unit codes are generated: `BSH-LBB08-00001`, `TEL-ALD32-00001`.
- Searchable list of units; optional serial number per unit; retire/reinstate.
- Print a sticker per unit (existing QR / Code 128 design).
- Print a range of stickers at once before an event.

## Non-goals / anti-goals

- No loans, borrower names, phone numbers, event assignment, chasing list.
- No kits, bulk quantities, or parent-child relations.
- No CSV import/export in this slice.
- Not linked to the Assets module: devices never appear in asset counts, kits,
  the audit log, or the asset CSV.

## Constraints

- Code format `CATEGORYCODE-MODELCODE-00001`. Printable ASCII, 26 bytes max
  (label encoders' limit), so category + model codes must fit in 20 chars.
- Codes are generated server-side only; the client never formats one.
- INV role only; RLS mirrors the rest of the module.
- Reuse `generateAssetTag` (`lib/assets.ts`) for the padding and
  `lib/labels.ts` for the sticker — no second formatter or label renderer.

## Approaches

**A. Separate `devices` + `device_categories` + `device_models` — chosen.**
Cannot disturb the Assets module, and the catalog gives clean codes and
grouping. Cost: a second catalog to maintain, and codes must be snapshotted so
renames cannot rewrite printed stickers.

**B. `device_pool` flag on `assets`.** One inventory, reuses the catalog. Rejected
by the user: they want the devices fully separate.

**C. Leave them outside the app.** Rejected: the label generator lives here.

## Design

### Schema — `0006_devices.sql`

```
device_categories(id uuid pk, name text not null, code text unique not null,
                  created_at, updated_at)
device_models(id uuid pk, category_id uuid fk not null, name text not null,
              code text not null, last_number int not null default 0,
              created_at, updated_at, unique(category_id, code))
devices(id uuid pk, model_id uuid fk not null, code text unique not null,
        serial_number text, location text,
        status asset_status not null default 'available',
        notes text, created_at, updated_at)
```

- The counter lives on the model (`last_number`); no separate counter table.
- `next_device_codes(model_id, count)` bumps `last_number` atomically and
  returns the starting number; the server formats
  `generateAssetTag(`${category.code}-${model.code}`, n)`.
- `devices.code` is written once and never regenerated; changing a model's code
  affects only units created afterwards.
- RLS on all three tables: INV select/insert/update, no delete.

### Screens

- **`/inv/devices`** — table like Assets: code, model, serial, location, status,
  actions. Search by code/serial, filter by category, paginated. Header summary:
  `2,000 receivers · 1,000 tour guides`.
- **`/inv/devices/models`** — the mini catalog: categories and models, two-pane
  like the existing Catalog page. Shows the next code each model will produce.
  Codes are editable only while a model has no units.
- **`/inv/devices/new`** — pick category → model, quantity (default 1),
  location, notes. Preview: `BSH-LBB08-00041 … 00090`. One batched insert.
- **`/inv/devices/[id]`** — edit serial/location/status/notes, retire, label link.
- **`/inv/devices/[id]/label`** — same sticker, same `qr` / `barcode` formats.
- **Label sheet** — `/inv/devices/labels?model=…&from=…&to=…` printable grid, so a
  2,000-unit event can be stickered in one print run.

### Rules

- Codes and the category/model prefix are immutable once units exist.
- Serial number is optional everywhere; batch adds leave it empty.
- No deletion — retire only, so a printed sticker never points at nothing.

## What's left to the builder

- List columns, page size, and how the category filter is presented.
- Batch insert chunking if 500+ rows in one statement times out.
- Label sheet layout (A4 grid vs one sticker per page).
- Whether the tab is called "Devices" or "Receivers".

## Open question for the user

None blocking. Both list/catalog screens are proposed above; approve or correct.

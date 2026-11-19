# Numbered devices — design (devices table, shared catalog)

Date: 2026-11-18
Status: awaiting approval
Supersedes: 2026-11-18-devices-module-design.md and earlier drafts

## Intent

10,000 Bosch IR receivers and ~1,000 Televic tour-guide units need a unique,
human-readable number and a QR/barcode sticker each. The borrower workflow
(name + phone + which unit) already lives in a separate receiver-tracker app;
this module owns identity only: which model a unit is, its code, its sticker.

The units must not appear in the Assets page, which is for the gear the team
uses daily.

## Goals

- A **Devices** tab of its own, listing units (not assets).
- Use the **existing** `categories` / `models` catalog — no second catalog.
- Batch-add units under a model; codes generated per model:
  `REC-BOSCH-LBB08-00001`, `TG-TELEVIC-ALD32-00001`.
- Optional serial per unit; search by code/serial; retire/reinstate.
- Sticker per unit (existing QR / Code 128 design) and a printable range sheet.

## Non-goals / anti-goals

- No loans, borrower names, phone numbers, event assignment, chasing list.
- No kits, bulk quantities, parent-child relations, CSV import in this slice.
- Devices never count as assets, never appear in kits, the audit log or the asset
  CSV export. The two inventories stay separate at the row level, sharing only
  the catalog.

## Constraints

- Code = `CATEGORYCODE-BRANDSLUG-MODELCODE-NNNNN`, printable ASCII, **26 bytes
  max** (label encoders). Validated when a model is saved: the prefix (minus the
  number) must fit in 20 characters.
- Codes are generated server-side only; the client never formats one.
- Reuse `generateAssetTag` from `lib/assets.ts` for padding and `lib/labels.ts`
  for the sticker.
- INV role only; RLS mirrors the rest of the module.

## Approaches

**A. Separate `devices` table, shared catalog — chosen.** No duplicate category
model, no disturbance to the Assets page. Cost: device rows live outside the
asset lifecycle, and the shared catalog now contains device categories.

**B. Separate `devices` + its own `device_categories` / `device_models`.**
Rejected: duplicates the catalog a second time.

**C. `device_pool` flag on `assets`.** Rejected by the user: units must not be
mixed into assets.

## Design

### Schema — `0006_devices.sql`

```
alter table public.models
  add column code text,                        -- short prefix, e.g. LBB08
  add column last_device_number int not null default 0;

create table public.devices (
  id uuid primary key default gen_random_uuid(),
  model_id uuid not null references public.models(id) on delete restrict,
  code text unique not null,
  serial_number text,
  location_id uuid references public.locations(id) on delete restrict,
  status public.asset_status not null default 'available',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

- The counter is `models.last_device_number` — no counter table.
- `next_device_numbers(model_id, count)` bumps it atomically and returns the
  starting number. The server formats
  `generateAssetTag(`${category.code}-${slug(models.make)}-${model.code}`, n)`.
- `devices.code` is written once, never regenerated. Renaming a model or editing
  a code affects only units created afterwards.
- RLS: INV select/insert/update on `devices`; no delete.

### Catalog additions

- Category `Receivers` (code `REC`), models e.g. `LBB08 8 channel`
  (make `Bosch`, code `LBB08`).
- Category `Tour guides` (code `TG`), model `ALD32` (make `Televic`, code `ALD32`).
- Model code is optional for asset-only models; the Devices add form refuses a
  model without one.
- One level is enough: category = device family, brand = the model's `make`.
  Do not nest brands as sub-categories — that would duplicate the brand and make
  the code's source ambiguous. Device codes never use `rootCategoryCode` + the
  global asset sequence, so a device can never come out as `REC-00001`.

### Screens

- **`/inv/devices`** — table like Assets: code, model (make + name), serial,
  location, status, actions. Search by code/serial, filter by category,
  paginated. Header: `2,000 receivers · 1,000 tour guides`.
- **`/inv/devices/new`** — category → model, quantity (default 1), location,
  notes; preview `REC-BOSCH-LBB08-00041 … 00090`; one batched insert.
- **`/inv/devices/[id]`** — edit serial/location/status/notes, retire, label link.
- **`/inv/devices/[id]/label`** — same sticker, same `qr` / `barcode` formats.
  The code prints large with `make + model` as text beneath it, so the model is
  readable even when the barcode is scuffed or the scanner is dead.
- **Label sheet** — `/inv/devices/labels?model=…&from=…&to=…`, printable grid for
  a whole event's units.
- Catalog page gains the model `code` field (used by devices, ignored by assets).

### Rules

- Codes are immutable once units exist; the model/category code fields lock when
  a model has units.
- Serial number is optional everywhere; batch adds leave it empty.
- No deletion — retire only, so a printed sticker never points at nothing.
- Scanner lookups check assets first, then devices (codes cannot collide because
  device codes always contain a model segment).

## What's left to the builder

- List columns, page size, category filter presentation.
- Batch insert chunking above ~500 rows.
- Label sheet layout (A4 grid vs one sticker per page).
- Tab name: "Devices" or "Receivers".

## Open question for the user

One: is `REC` (device family) the right category level, with the brand coming
from the model's `make` field — or do you want categories named after brands
(`Bosch` = `BSH`) with the family implied?

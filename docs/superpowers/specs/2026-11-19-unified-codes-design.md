# Unified asset/device codes — design

Date: 2026-11-19
Status: awaiting approval
Supersedes: 2026-11-18-devices-module-design.md

## Intent

Every labelled item should tell a technician what it is by reading the sticker:
family, brand, model, then the number. Codes are derived from the existing
catalog (`category → sub-category → model`), so one rule serves assets and the
new Devices module.

A separate receiver-tracker app owns borrower data (name, phone, which unit).
This system owns identity: the code and the sticker.

## Goals

- Code format `[category]-[subcategory]-[model]-NNNNN`, uppercase, from the
  catalog. Shorter trees simply omit the missing segment.
- Catalog codes are entered when a category or model is created and can be
  corrected later; codes are unique and uppercase.
- Assets use this scheme for new tags; devices (receivers, tour guides) use the
  same scheme in their own table and tab.
- Batch-add units under a model; print a sticker per unit or a sheet per range.

## Non-goals / anti-goals

- No renumbering of existing assets. Their tags are on physical labels.
- No loans, borrower names, phones, event assignment or chasing list.
- No kits changes, no bulk changes, no CSV import for devices in this slice.
- Devices never appear in assets counts, kits, the audit log or the asset CSV.

## Constraints

- Sticker encoders cap at **26 bytes**, so the prefix (everything before the
  number) must be ≤ 20 characters. Validated when a category/model code is saved.
- Codes are generated server-side; the client never formats one.
- Uppercase everywhere; uniqueness is case-insensitive.
- INV role only; RLS mirrors the module.
- Reuse `generateAssetTag` for padding and `lib/labels.ts` for stickers.

## Design

### Code rule

```
prefix(model) = [codes of category ancestors, root first] + model.code, joined "-"
code          = generateAssetTag(prefix, n)          // PREFIX-00001
```

- `Receivers > Bosch` + model `LBB08` → `REC-BSH-LBB08-00001`
- `Audio` + model `SM58` → `AUD-SM58-00001`
- Kits (no model) → `KIT-00012`, unchanged, on the global `asset_tag_seq`.
- Category or model missing a code → tag creation fails with
  "Give this category/model a code in Catalog."
- Sub-categories are for functional groupings (e.g. `Audio > Microphones`).
  Brand does not need its own level: it is on the model's `make` and in the
  sticker's text line, and every extra level lengthens the printed code.

### Data model — `0006_codes_and_devices.sql`

```
alter table public.models
  add column code text,
  add column last_number int not null default 0;          -- per-model counter

unique index on public.categories (upper(code)) where code is not null;
unique index on public.models (category_id, upper(code)) where code is not null;

public.next_asset_number(model_id uuid default null) returns bigint
  -- null → nextval(asset_tag_seq) (kits); otherwise bumps models.last_number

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

- The counter is shared by assets and devices of the same model, so a code can
  never repeat across the two tables.
- `devices.code` and `assets.asset_tag` are written once and never regenerated;
  editing a catalog code affects only future codes.
- RLS on `devices`: INV select/insert/update, no delete.

### Catalog

- Category form: code input (exists) — required, uppercase, uniqueness-checked.
- Model form: **new** code input, required — uppercase, unique within its
  category, prefix-length validated.
- New **edit category** action (currently create/delete only) so a legacy
  category with no code can be fixed. Model editing already exists and gains the
  code field. Codes lock when the category/model already has assets or devices.

### Assets

- `tagPrefixFor` returns the ancestor codes + model code instead of the root
  code; `next_asset_tag` is replaced by `next_asset_number(model_id)`.
- A tagged asset (serialized or kit-child) requires a model with a code.
  Bulk assets keep no tag.
- Existing tags are untouched.

### Devices

- `/inv/devices` tab: table like Assets (code, make + model, serial, location,
  status), search by code/serial, filter by category, paginated.
- `/inv/devices/new`: category → model, quantity, location, notes; preview of
  the codes to be created; one batched insert.
- `/inv/devices/[id]`: edit serial/location/status/notes, retire/reinstate.
- `/inv/devices/[id]/label`: same sticker, same `qr` / `barcode` formats, code
  large with `make + model` as text beneath it.
- `/inv/devices/labels?model=…&from=…&to=…`: printable sheet for a range.
- Kit prefix stays `KIT`; device codes never use the asset sequence.

### CSV import

- Blank-tag rows use the model chain (not the root code).
- Auto-created categories get a derived code (as today); auto-created models get
  a derived code from the model name, uppercased and deduped per category.
- Rows whose model has no code fail with the catalog message, not a raw error.

## Slices

1. **Codes** — migration, catalog code UI + category edit, tag generation,
   CSV import, tests. Touches existing behaviour; verify alone.
2. **Devices** — table, tab, add/batch, edit/retire, labels, label sheet.

## What's left to the builder

- Whether the device list groups by model or stays flat with a filter.
- Batch insert chunking above ~500 rows.
- Label sheet layout (A4 grid vs one sticker per page).
- Tab name: "Devices" or "Receivers".

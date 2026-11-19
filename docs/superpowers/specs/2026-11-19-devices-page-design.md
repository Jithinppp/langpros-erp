# Devices page — design

Date: 2026-11-19
Status: approved (user: "ill use current catalog system for receivers so add that page")

## Intent

~10,000 Bosch IR receivers and ~1,000 Televic tour-guide units are individually
numbered gear handed to audience members. The borrower record (name, phone,
which unit) lives in a separate receiver-tracker app. This module owns only
identity: brand, model, an optional serial, a readable code and a sticker.

They must not sit in the Assets page, which is for the team's daily gear.

## Goals

- A **Devices** tab listing receivers and tour guides.
- Reuse the existing `categories` / `models` catalog — no second catalog.
- Device codes `CATEGORYCODE-MODELCODE-00001`, e.g. `REC-LBB08-00001`,
  numbered per model.
- Batch-add N units under a model; optional serial per unit; retire/reinstate.
- A sticker per unit using the existing QR / Code 128 renderer.

## Non-goals

- Asset tags are unchanged. The model `code` is read only by the Devices module.
- No loans, borrowers, phones, events, chasing lists.
- No kits, bulk quantities, CSV import, audit-log entries, or asset counts.
- No label sheet for a range in this slice (next slice).

## Design

### Schema — `0006_devices.sql`

```
alter table public.models
  add column code text,                     -- e.g. LBB08; devices only
  add column last_device_number int not null default 0;

unique index on public.models (category_id, upper(code)) where code is not null;

create table public.devices (
  id uuid, model_id uuid not null, code text unique not null,
  serial_number text, location_id uuid, status asset_status default 'available',
  notes text, created_at, updated_at
);
```

- Counter lives on the model; `next_device_numbers(model_id, count)` bumps it
  atomically and returns the last number allocated.
- Code prefix = root category code + model code, built server-side with the
  existing `rootCategoryCode` and `generateAssetTag` helpers.
- RLS: INV only, no delete.

### Screens

- `/inv/devices` — table like Assets: code, model, serial, location, status.
  Search by code/serial, filter by category, paginated.
- `/inv/devices/new` — model, quantity, location, notes. One RPC, chunked insert.
- `/inv/devices/[id]` — edit serial/location/status/notes, retire, label link.
- `/inv/devices/[id]/label` — the same sticker, code large with `make + model`
  as text beneath it.

### Rules

- Codes are written once; editing a catalog code affects only future units.
- No deletion; retiring keeps the sticker meaningful.
- Missing category or model code → refuse with "Give this category/model a code
  in Catalog."

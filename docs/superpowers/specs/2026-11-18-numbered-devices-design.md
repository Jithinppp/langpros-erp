# Numbered devices (pool gear) — design

Date: 2026-11-18
Status: awaiting approval

## Intent

10,000 Bosch IR receivers and ~1,000 tour-guide units need a unique,
human-readable number and a QR/barcode sticker each. The borrower workflow
(name + phone + which unit) already lives in a separate receiver-tracker app.
This ERP only needs to own the identity: the number, the label, the record that
the unit exists.

They cannot be `bulk` (no per-unit identity) and they must not be mixed into the
Assets list, where 11,000 rows would bury the gear people use daily.

## Goals

- Create units in one batch: pick a model, a count, a location → N asset rows
  with tags from the existing sequence.
- Look up a unit by number and print its label.
- Print labels for a number range in one go — 11,000 single prints is unusable.
- Keep numbered devices out of the Assets list and the CSV export by default.

## Non-goals / anti-goals

- No loans, borrower names, phone numbers, event assignment or chasing list.
  That is the tracker app's job.
- No new table and no second inventory module.
- No changes to how maintenance, editing or retiring an individual asset works.
- Success is *not* "a receiver tracker" — if this starts growing borrower
  records, it has failed.

## Constraints

- Tag format is `PREFIX-00001`, prefix from the root category code, number from
  `asset_tag_seq`. Printable ASCII, 26 bytes max (label encoders' limit).
- The label page already exists at `/inv/assets/[id]/label` (4×2 in page, ~2×1
  in sticker, QR and Code 128 modes).
- `kind` keeps its meaning (serialized/bulk/kit). Pool gear is *serialized*;
  the pool flag is a separate concern.
- INV role only, same RLS as the rest of the module.

## Approaches

**A. One row per unit behind a pool flag — chosen.** Each receiver is a
serialized asset with its own tag and a `device_pool = true` marker. Reuses the
tag sequence, label page, import, audit log and RLS. 11k rows is nothing for
Postgres; the list is the only real cost, and it needs pagination regardless.

**B. One row per model with a number range.** Cheapest, but the ERP then cannot
label, look up or retire unit `0042` as a thing. Rejected: they want a barcode
with the unique number on every device.

**C. Leave them out of the app.** Rejected: the label generator lives here.

## Design

1. **Migration `0006_device_pool.sql`** — `alter table public.assets add column
   device_pool boolean not null default false;` plus a partial index on
   `(model_id)` where `device_pool`.

2. **Batch create** — `/inv/devices/new`: model (or category + model name),
   quantity, location. One RPC allocates N numbers from `asset_tag_seq` at once,
   and one batched insert writes the rows (~500 per statement). Each row keeps
   the normal defaults (status available, condition good, ownership owned).

3. **Numbered devices page** — `/inv/devices`, new nav item under Kits. Grouped
   by model: `Bosch IR Receiver — 2,000 units · 00001–02000 · Store`, expandable
   to the units, paginated, with a number search that jumps to the unit's normal
   asset detail page.

4. **Label sheets** — `/inv/devices/labels?model=…&from=…&to=…&format=qr`:
   a printable grid of labels for a range, so a 2,000-unit event can be stickered
   in one print run. Single-unit printing stays on the existing label page.

5. **Exclusion** — the Assets list query and the CSV export add
   `device_pool = false`. Numbered devices are reachable only from
   `/inv/devices`.

Numbering is automatic: create catalog categories (e.g. "IR Receivers" code
`IRR`, "Tour Guides" code `TG`) and their models, then batch-create units →
`IRR-00001…`, `TG-00001…`.

## What's left to the builder

- Grouping/pagination details on `/inv/devices`; how a group expands.
- Label sheet layout (grid per A4 sheet vs one sticker per page for a Zebra).
- Whether the dashboard's "Serialized" count includes pool units (proposal:
  exclude them, add no new card until they ask).
- Batching strategy if a single insert of 500 rows times out.

## Open question for the user

Label sheets: A4-style grid (cheap, works with any printer, cutting involved) or
one sticker per page (label printer, no cutting, slower to print 2,000)? Both can
ship together if the grid handles the 2×1 sticker size.

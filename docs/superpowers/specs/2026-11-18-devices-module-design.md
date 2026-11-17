# Numbered devices — design (separate table)

Date: 2026-11-18
Status: awaiting approval
Supersedes: 2026-11-18-numbered-devices-design.md (pool flag on `assets`)

## Intent

10,000 Bosch IR receivers and ~1,000 tour-guide units need a unique,
human-readable number and a QR/barcode sticker each. The borrower workflow
(name + phone + which unit) already lives in a separate receiver-tracker app;
this module only owns identity: brand, model, optional serial, the code, the
label.

These units must not appear in the Assets page, which is for the gear the team
uses daily.

## Goals

- A **Devices** tab of its own: searchable list of receivers and tour guides.
- Add one unit, or a batch of N units, with a code generated per prefix.
- Optional serial number per unit — typed later, never required.
- Print a sticker for a unit (existing QR / Code 128 design).
- Retire/reinstate a unit, edit brand/model/serial/notes.

## Non-goals / anti-goals

- No loans, borrower names, phone numbers, event assignment, chasing list —
  that is the tracker app's job.
- No kits, no bulk quantities, no parent-child relations.
- No CSV import/export in this slice (add later if it hurts).
- Not a replacement for the Assets module and not linked to it: a device is not
  an asset and never appears in asset counts, kits or the audit log.

## Constraints

- Codes are `PREFIX-00001`: printable ASCII, 26 bytes max (label encoders).
- Prefix is chosen at add time (`BSH`, `TG`, …), per batch.
- INV role only; RLS on the new table mirrors the rest of the module.
- Reuse `lib/labels.ts` and the sticker layout already used by
  `/inv/assets/[id]/label` rather than writing a second label renderer.

## Approaches

**A. Separate `devices` table — chosen.** Cannot disturb the Assets module at
all, no `kind` interactions, tiny surface. Cost: a second inventory — labels and
numbering are separate code paths, and it will never reconcile with assets.

**B. `device_pool` flag on `assets`.** One inventory, reuses sequence, labels,
import, audit. Rejected by the user: they want the devices fully separate.

**C. Leave them outside the app.** Rejected: the label generator lives here.

## Design

### Schema — `0006_devices.sql`

```
device_prefix_counter(prefix text primary key, last int not null)
devices(
  id uuid pk,
  code text unique not null,
  code_prefix text not null,
  type text not null check in ('receiver','tourguide'),
  brand text not null,
  model text not null,
  serial_number text,
  location text,
  status asset_status not null default 'available',   -- reuse the enum
  retired_at timestamptz,
  notes text,
  created_at, updated_at
)
```

Codes come from one RPC: `next_device_codes(prefix text, count int) returns
setof text` — atomically bumps `device_prefix_counter` and returns
`BSH-00001…BSH-00010`. The client never formats a code, same rule as asset tags.

RLS: INV role select/insert/update, matching the other module tables.

### Screens

- **`/inv/devices`** (new nav item): table like the Assets page — code, type,
  brand, model, serial, location, status, actions. Search by code/serial,
  filter by type, paginated. Batch-added units show as individual rows; a
  summary line above the table reads `2,000 receivers · 1,000 tour guides`.
- **`/inv/devices/new`**: brand, model, type, prefix (datalist of prefixes
  already used), quantity (default 1), location, notes. Creates N rows in one
  insert. Serial left empty for batch rows.
- **`/inv/devices/[id]`** edit: brand, model, serial, location, status, notes;
  retire/reinstate.
- **`/inv/devices/[id]/label`**: same sticker, same formats (`qr`, `barcode`).

### Rules

- Code prefix and digits are immutable after creation — printed stickers must
  never lie.
- Deleting is not offered; retiring is.

## What's left to the builder

- Exact list layout/columns and page size.
- Whether a batch bigger than ~500 rows inserts in chunks.
- Label sheet for a range (print `BSH-00001…00500` at once) — needed before the
  first event, but it is a separate slice after the module works.
- Whether the tab is called "Devices" or "Receivers".

## Open question for the user

Numbering: per-prefix counters (`BSH-00001` and `TG-00001` — my proposal) or one
shared counter across both types?

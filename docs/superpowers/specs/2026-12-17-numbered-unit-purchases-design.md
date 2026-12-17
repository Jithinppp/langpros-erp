# Numbered-unit purchases + archived units — Design

**Status:** Draft (awaiting approval)
**Date:** 2026-12-17
**Slice:** numbered units only; assets adopt purchases later

## Why

Numbered units are bought in batches: 100–200 receivers on one vendor invoice, one
purchase date, one total cost. Today the add-units form captures model, quantity,
location, notes and optional serials, and `numbered_units` has no purchase columns at
all, so the invoice and date are lost. The only purchase data in the app lives on
`assets` (`vendor`, `invoice_no`, `purchase_date`, `purchase_cost`).

Deleted numbered units also disappear: `deleteDevices` stamps `deleted_at` and every
query hides them, with no page to review them or remove the record for good.

## Goals

- Record a purchase once (vendor, invoice number, date, total cost) and attach the units
  it created, instead of repeating it per unit.
- One purchase can hold units of several models (100 receivers + 100 chargers on one
  invoice).
- A unit shows the purchase it came from; a purchase page lists its units.
- Archived numbered units page, with a permanent delete.

## Non-goals

- No purchases index page. A purchase is reached from a unit, or from the picker in the
  add-units form.
- No `purchase_id` on `assets` yet; they keep their own purchase fields.
- No restore from archive (matches archived assets: permanent delete only).
- No per-unit cost split, freight, tax or currency handling; one total per invoice.
- Purchase vendor is a `suppliers` link (migration 0047), matching assets; a new name typed on the form is added to Suppliers.

## Constraints

- INV only. Pages live under `/inv`, whose layout already gates on role INV, and
  `is_inv()` covers INV and PM-INV for the data layer.
- Units are soft-deleted via `deleted_at`; codes are never reused.
- `checkouts.unit_id` is `on delete restrict`, so a permanent delete has to clear that
  unit's checkout history first — the same thing `hard_delete_asset` does.

## Approach (chosen: purchase record)

Chosen: a `purchases` row plus `numbered_units.purchase_id`. The invoice is a real
business object: one row to edit, one invoice can cover several models, and the record
survives the units.

Rejected: purchase columns on every unit (editing an invoice means 200 rows, and
cross-model invoices only group by matching text); modelling the batch as a kit asset
(a purchase is not gear you check out).

## Design

### Schema — migration `0046_numbered_unit_purchases.sql`

```
purchases
  id uuid pk default gen_random_uuid()
  supplier_id uuid references suppliers(id) on delete set null
  invoice_no text
  purchase_date date
  total_cost numeric(12,2) check (total_cost >= 0)
  created_at, updated_at timestamptz not null default now()

numbered_units
  purchase_id uuid references purchases(id) on delete set null   (indexed)
```

- RLS: `purchases_inv_all` for `is_inv()`, `purchases_read` for authenticated — the same
  pair `suppliers` and `unit_cases` use. `trg_log_purchases` writes inserts, edits and
  deletes to `logs` like every other inventory table, and `"purchases"` joins
  `LOG_ENTITIES` (`lib/queries/log.ts`) so the Log page filters by it.
- `hard_delete_numbered_unit(p_unit uuid)`, security definer, mirrors
  `hard_delete_asset`: INV only, refuses a unit that is not archived, deletes that
  unit's `checkouts` rows, then the unit. Granted to authenticated.

### Add units form — `/inv/devices/new`

Below the existing fields, an optional **Purchase** block. No toggle: a picker and a
row of inputs, and the picker wins when both are used.

```
Purchase (optional)
  Add to an invoice  [ — none — ▾ ]        (50 most recent: INV-2026-041 · Bosch · 12 Mar 2026)
  or record a new one:
  Vendor [Bosch          ]  Invoice no [INV-2026-041]
  Date   [2026-03-12     ]  Total cost [12,400.00]
```

This keeps the form a server component — no client-side show/hide state.

- Every purchase field blank and no existing picked → the units are saved with
  `purchase_id = null` (initial stock, donations).
- No existing picked and any new field filled → one `purchases` row, then the units link
  to it. An existing pick ignores the new fields.
- If the purchase insert succeeds and the unit insert then fails, the empty purchase row
  stays. It is the real invoice; the user can add units to it later.
- Validation reuses `text`, `date` and the number checks the actions already use.

### Unit page — `/inv/devices/[id]`

A **Purchase** detail row: `INV-2026-041 · Bosch · 12 Mar 2026`, linking to the purchase.
The page keeps its live-only filter (`deleted_at is null`): archived units are not
viewable here, only on the archived list and the purchase page.

### Purchase page — `/inv/purchases/[id]`

- Header: invoice number (or "Purchase"), vendor, date, total cost.
- Table of every unit bought on it: code, model, serial, location, status; archived units
  read "deleted".
- Count line: `N units`. `notFound()` when the id does not exist.
- Read-only; editing a purchase is not in this slice.

### Archived units

- `/inv/devices` header gains an **Archived** link.
- `/inv/devices/archived` lists units with `deleted_at is not null`: code, model,
  serial, location, purchase, deleted date, and a **Delete permanently** action. Rows
  do not link to the unit page (it 404s archived units).
- The action calls `hard_delete_numbered_unit` and reports through the existing toast
  (`toast="removed"` on `ConfirmAction`, plus a refresh) so the row disappears in place.
- The archived assets page has the same button without `toast`, so its dialog never
  closes after a delete. Fix that one-line omission while mirroring the pattern.

## Files

- `supabase/migrations/0046_numbered_unit_purchases.sql` (new)
- `app/inv/devices/new/page.tsx`, `app/inv/devices/actions.ts`
- `app/inv/devices/page.tsx` (archived link), `app/inv/devices/[id]/page.tsx` (purchase row)
- `app/inv/devices/archived/page.tsx` (new)
- `app/inv/purchases/[id]/page.tsx` (new)
- `app/inv/assets/archived/page.tsx` (toast fix)
- `lib/types.ts` (`Purchase`, `numbered_units.purchase_id`)

## Left to the builder

Column order, empty states, copy, and whether the purchase picker is a select or a
typeahead once the list grows.

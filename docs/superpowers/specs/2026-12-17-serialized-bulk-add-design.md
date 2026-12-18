# Add serialized items by model + collapsed gear list — Design

**Status:** Draft (awaiting approval)
**Date:** 2026-12-18
**Slice:** serialized assets only; bulk, numbered units and kits unchanged

## Why

Serialized items are expensive, carry a unique serial + QR, and are scanned out
and back in one unit at a time. A project often needs 20–30 of the same model
(30 iDesks, 20 booths). Today the Add-gear browser lists every serialized unit as
its own row, so booking 30 means ticking 30 rows, and the gear list then shows 30
rows. The PM wants to add them the way bulk items are added — a count — while each
unit keeps its serial and the scan-out/scan-in flow stays exactly as it is.

## Goals

- In the Add-gear browser, group serialized units by model and add them with a
  count input, like bulk items.
- "Add 30" books up to the free count; each unit still becomes its own line with
  its own serial/QR, individually scanned out and in, marked missing, checked for
  clashes.
- The gear list collapses same-model serialized lines into one expandable row
  ("30 × iDesk") instead of 30 rows, with a live "X of N out".

## Non-goals

- No "scan any free unit" booking (a single quantity line whose specific serials
  are assigned at scan time). The tech scans the assigned serials; this is the
  larger alternative and stays out of scope.
- No change to checkout, check-in, scanning, or the tech project page.
- No change to how bulk, numbered units, kits or sub-rented items behave.

## Constraints

- The scan gun works only on assets present on the plan (`project_items.asset_id`),
  so a serialized group must remain 30 real lines underneath — not one count row.
  That also keeps per-unit condition, missing and history untouched.
- `addProjectLine`'s per-asset rules (status, kit-family clash, duplicate) are the
  single source of truth; the group path reuses them, never reimplements them.
- A serialized asset without a `model_id` cannot be grouped and keeps its own row.

## Approach (chosen: group-add + collapsed display)

Two changes, both UI/action only — no schema migration:

1. **Add flow** — group matching serialized assets by model (in every view) and
   show one count row per model ("iDesk · 27 free") with a quantity input + Add.
   Submitting resolves up to that many free units and creates one line per unit.
2. **Display (B2)** — the gear list collapses same-model serialized lines into one
   expandable row with an aggregate status; expanding lists the individual tags.

Rejected: booking a single quantity line and assigning serials at scan time
("scan any free unit") — larger (schema + checkout RPC + tech page), and the
assigned-serial scan flow already matches the described workflow.

## Design

### Add flow — `addProjectLine` + `gear.tsx` browse

`addProjectLine` (in `app/pm/actions.ts`) gains one optional field,
`serialized_model_id`, mutually exclusive with `asset_id`/`model_id`. When present:

1. Load the project (window, status) and reject completed/cancelled as today.
2. Resolve candidates: `assets` where `model_id = serialized_model_id`,
   `kind = 'serialized'`, `parent_kit_id is null`, `status = 'available'`, ordered
   by `asset_tag` asc then `id` asc (deterministic — lowest tags first).
3. For each candidate, up to `quantity`, run the existing single-asset path (the
   same recursion `addProjectLines` already uses), so status, clash and duplicate
   checks are identical. Count successes and the first failure.
4. Return:
   - all added: `receipt = "30 gear items added · TAG-100 … TAG-129"`;
   - partial: `"X of N added — <first error>"`;
   - none: the first error.

`shortcut:` resolving candidates and inserting are separate statements, so two PMs
grabbing the last few units at once could both pass — the same known race as the
per-line add, widened by N rows, not worth a lock yet.

In `gear.tsx`, when `kindFilter === "serialized"`:

- Group `assetMatches` by `model_id` (add `model_id` to the asset select). Each
  model becomes one row: name + make, an **available** count, and a `LineForm`
  with `hidden: { serialized_model_id }`, `fixedQty: false`, `maxQty: available`.
- Serialized assets with no model keep an individual row so nothing is unaddable.
- `available` is the status-based count in memory; overlapping bookings are not
  subtracted (they surface as a partial add). `shortcut:` show clash-free counts
  later if overlaps become common.
- The browser marks what is already on this project's own gear list: a
  serialized model row shows `N in project` beside Free and excludes those units
  from its available count; a row with nothing addable left (single asset already
  on the list, or serialized model fully on it) shows `Already in project`
  instead of the Add control and cannot be ticked.
- The group add resolves candidates, checks clashes and inserts the lines in one
  batch (one project lookup shared), not one full add per unit.
- The grouping applies in every view (not only the "Serialized items" filter):
  serialized units always collapse into one model row, while bulk stock, kits
  and numbered units keep their existing rows. Individual model-less serialized
  assets keep a row. The grouped rows render through the shared `GearAddTable`
  (tick selection and bulk add included), so there is one browser table.

The grouped rows carry `serialized_model_id` through `GearAddRow` and
`PickableGear`/`addProjectLines`, so a ticked serialized model row adds N
serialized units through the same `addProjectLine` path.

### Gear list display — collapsed group (B2)

In `gear.tsx`, own, non-subrent serialized lines that share a `model_id` render as
one collapsible row instead of one row each:

```
▸ 30 × iDesk · Bosch          12 of 30 out        [remove group]
   ├─ TAG-100   out
   ├─ TAG-101   back
   └─ … (28 more)
```

- Collapsed: `N × <name> · <make>`, an aggregate status (`X of N out`, plus
  `Y back` once any return), and a group remove (removes every line in the group —
  the existing per-line checkin guard applies to each).
- Expanded: the individual tags, each with its own status badge and its existing
  per-line remove (X).
- A group counts as **one** row for the gear-list pagination; the expanded tags are
  not paginated (a scrollable list capped at the group size).
- The collapse is a small client component (`components/gear-line-group.tsx`) that
  toggles open state; the data stays server-fetched.

### What does not change

The scan gun, `checkout_asset`/`checkin_asset`, the tech project page, and the
per-unit missing/damage flow are all untouched: the 30 lines are ordinary
serialized lines. The tech scans the assigned tags out and back in.

## Files

- `app/pm/actions.ts` — `addProjectLine` accepts `serialized_model_id`.
- `app/pm/projects/[id]/gear.tsx` — grouped browse rows, `model_id` on the line
  select, collapsed gear-list rendering.
- `components/gear-line-group.tsx` (new) — collapsible serialized group row.

No schema change; no new dependency.

## Left to the builder

- Whether the quantity input defaults to 1 or to the free count ("add all").
- The exact expanded-list layout (scroll vs. full list) for large groups.
- Copy and empty state for a "Serialized items" view with nothing free.

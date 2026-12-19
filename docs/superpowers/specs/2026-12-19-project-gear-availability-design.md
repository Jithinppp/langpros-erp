# Project gear availability — Design

**Status:** Approved in conversation (2026-12-19)
**Date:** 2026-12-19

## Intent

Two events can share a date. When the first phone/CCU/bulk item is on job A,
job B must see how much is already held by job A, how much is free, and must
not let the PM book the same stock twice. The current app enforces part of
this server-side, but the Add gear browser shows wrong counts for
serialized-by-model groups and never shows which job holds the rest.

## Goals

- One availability calculation used by the Add gear table, the project gear
  list, the server actions and the Availability page.
- Show `Free` and the jobs holding the rest for serialized groups, bulk stock
  and numbered units; keep zero-free rows visible and disabled.
- Cap the quantity input at what is free on the project's window.
- Reject over-allocation on add, edit and date changes with the conflicting
  job named.
- Serialized-by-model adds pick only free units, lowest `asset_tag` first.

## Non-goals

- No soft-hold / option expiry workflow; every non-completed, non-cancelled
  project is a hard hold.
- No change to scanning, checkout/check-in, missing/damage, kit internals,
  sub-rent limits, export formats or the tech project page.
- No DB-level transaction lock in this slice (existing check-then-insert race
  stays; documented as a shortcut).

## Current weaknesses (why this change)

- `groupSerializedAssets` counts `status = "available"` only; overlapping
  `project_items` are ignored in `gear.tsx`. The page shows 3 free when 1–2
  are on another overlapping job, and `maxQty` lets the PM ask for 3.
- `addProjectLine`'s `serialized_model_id` path does check clashes, but only
  after submit; it inserts the free subset and returns a partial-add message.
- Bulk and numbered rows subtract overlapping claims for the cap, but do not
  show the holding job and are filtered out entirely at 0 free.
- Claim queries are duplicated in `gear.tsx`, `app/pm/actions.ts` and
  `lib/queries/availability.ts`; the Availability page omits serialized
  models.
- `updateProject` blocks date moves only for serialized/kit clashes; bulk and
  numbered overfills are left on the gear list as a "short" badge.

## Rules

### Window

- Hold window is `load_in_date` → `load_out_date`.
- If a load date is missing, fall back to the matching event date
  (`event_start_date` / `event_end_date`).
- If both sides are missing, the project holds gear on every date (current
  behaviour; the Add gear screen keeps its existing warning).
- Windows overlap when `aStart <= bEnd && bStart <= aEnd` (touching windows
  conflict), same as `lib/schedule.ts`.

### Active holds

A project holds stock when `status` is not `completed` and not `cancelled`.
Soft-deleted projects are already hidden by RLS and never appear in a join.
Sub-rent lines (`subrent = true`) never consume owned stock.

### Free stock by item type

For a project P, a claim is a `project_items` row on another active project Q
whose window overlaps P's window, with `subrent = false`.

- **Serialized unique / kit**: each asset is atomic. A clash exists if any
  member of the asset's kit family (itself, ancestors, descendants) is on
  another overlapping active project. For a kit row, the clash is because a
  member is booked; for a serialized-by-model row, a unit is booked if that
  exact asset is in a claim.
- **Serialized by model** (`kind = serialized`, top-level, has `model_id`):
  `free = available units of that model not on P and not claimed elsewhere`.
  Added quantity resolves the lowest-tag free units first.
- **Bulk** (`kind = bulk`): `total = asset.quantity`; unavailable stock
  (`in_repair`, `missing`, `retired`) is not bookable; `free = total −
  claimed quantity` (other projects' overlapping `asset_id` lines).
- **Numbered units** (`is_numbered = true` models): `total = numbered_units`
  with status `available` or `checked_out` and not deleted; `free = total −
  claimed quantity` (other projects' overlapping `model_id` lines).
- **Own project**: its existing lines are not claims against itself. Adding
  free = total bookable − own current allocations − other claims; editing a
  count line replaces its own quantity (`other claims` only).

### Dates and shortages

Adding or editing a line fails when the resulting own quantity exceeds
`total − other claims`, with the exact free number and the holding job(s)
where relevant.

Moving a project's dates re-checks every own line on the new window. If a
serialized/kit asset would clash, or a bulk/numbered line would over-allocate,
the date change is refused with the conflicting job named. Reduce the line or
sub-rent the overflow first.

## Data and UI

### Shared loader

New `lib/queries/project-availability.ts` (server only):

- `getProjectAvailability(projectId, window)` returns, for the project's
  window, a map of claims for every asset and model referenced by the
  caller's candidate scope, plus `loadKitFamily` helpers as needed.
- Loads claims in batched `fetchAllRows` queries (`.neq("project_id", id)`,
  `.eq("subrent", false)`, active project filter in memory, `windowsOverlap`).
- Excludes unavailable stock and computes free counts with the existing
  `freeStock` / new pure helpers.
- Used by `gear.tsx`, the add/edit/date-move actions and the Availability
  page. The duplicated inline claim queries in those files are removed.

Pure maths stays in `lib/availability.ts` (or a sibling) and is unit tested
without a database: claim aggregation over a window, serialized free list,
bulk/numbered free counts, own-line replacement.

### Add gear table (`components/gear-add-table.tsx`, `gear.tsx`)

- Extend `GearAddRow` with `claims: AvailabilityClaim[]` and a distinct
  `blocked` state; keep `free`. A claim carries the holding project's id,
  job id, event name and dates so the row can link to it.
- Every row shows `Free N` and the holding jobs, e.g.
  `Free 1` with muted `2 on JOB-20261219-001`; multiple jobs are listed
  comma-separated. Each job id is a link to that project in the current area
  (`areaHref('/pm/projects/<id>', area)`), with a native `title` tooltip
  showing the event name, job id and load window. Single assets/kits show the
  same linked `On JOB-…` clash.
- The project's own `N in project` count uses the same job-id link pattern
  (pointing at the current project, tooltip with its name and dates) instead
  of the generic "in project" copy.
- Zero-free rows (serialized groups, bulk, numbered) remain in the table,
  disabled for ticking/Add, instead of being filtered out.
- Quantity inputs and bulk-add payloads stay capped at `free`; `Already in
  project` rows stay disabled.
- `serialized_model_id` rows show `N in project` beside Free as today and
  exclude own units from the addable count.

### Availability page (`lib/queries/availability.ts`)

- Add serialized-by-model rows (`total`, unavailable, claims, free) using
  the shared claim logic, alongside the current numbered-unit and bulk rows.
- Keep the per-job claim list with dates.

### Project gear list

- `short` badge / `X free` badges use the shared calculation. No visual
  change beyond correct numbers.

## Left to the builder

- Exact markup for the claim line in a table cell (small muted text under
  the Free badge; do not add a new badge style).
- Whether the holding jobs in the Add table are plain text or a link; plain
  text is the minimal first cut.
- How many claims to show before summarising; show all job numbers joined,
  the dates stay on the Availability page.

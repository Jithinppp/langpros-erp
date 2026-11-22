# PM Projects & Warehouse Flow — Design

**Date:** 2026-11-22
**Status:** pending approval
**Builds on:** the INV module, the numbered-units module, and `/tech` check in/out already shipped.

## Intent and why

The AV company runs events. A project manager staffs each event with gear —
some of it individually stickered (laptops, control units, kits), some of it
in bulk (XLR), and most of it in receiver fleets (thousands of numbered
units). Technicians physically load the trucks. Today the PM's plan and the
warehouse's reality live in different places, and the per-event whereabouts of
receivers is tracked by hand in a separate app.

This module makes the project the plan, the scan the record, and the flight
case the bridge between "200 receivers on the list" and "these 100 specific
units went to this show".

## Goals

- PM composes a gear list per project mixing assets (serialized, kits, bulk
  counts) and numbered-unit counts.
- A tech scanning stickered gear at load-out and load-back-in is the record —
  the scan trail is the forget-protection ("never leave an item behind,
  never miss one back").
- One case QR takes a whole flight case of specific numbered units in and out.
- Subrent: PM can add more than the warehouse owns; the overflow line is
  flagged subrent and bypasses availability rules.
- Double-booking of individually-identified gear (serialized, kits) across
  overlapping load-in→load-out windows is blocked by the app.
- Everything lands in the Log like every other table.

## Non-goals

- Borrower/person-level tracking of receivers (the separate receiver app;
  case scans give per-unit event history for free, but no person assignment).
- Reports UI, stocktake UI, quarantines.
- Mobile app (web only; pages are responsive).
- PM booking a *specific* flight case on a project — cases are a warehouse
  concept; the PM plans counts.
- Automatic splitting of a 250-count into 200 own + 50 subrent lines; the PM
  adds two lines.

## Anti-goals

- A flow where a tech must scan 200 receivers or bulk items one by one.
- Blind trust in case contents: case check-in prompts a contents check, and
  case membership is editable, or the case records rot.
- Any hard delete.

## Current state (what exists today)

- `projects` (job_id unique, project_type_id FK, client, event_name,
  load_in_date, load_out_date, venue/hall/address/city/postcode, lat/lng,
  status enum draft|confirmed|prep|on_site|completed|cancelled, notes,
  created_by), `project_types` (name, unique code), `project_items`
  (project_id, **asset_id not null**, quantity, notes),
  `checkouts` (asset_id **not null**, project_id, user_id, checked_out_at,
  checked_in_at, condition_out/in, notes).
- RLS: projects/project_items/checkouts are INV-read only. No PM/TECH
  policies. No Log triggers on projects/project_items.
- Roles: INV full app; TECH has `/tech` (search tag → check out to self via
  `checkout_asset(p_asset, p_condition, p_notes)`; check in via
  `checkin_asset(p_checkout, ...)`); PM has nothing yet.
- `numbered_units` (own table, soft-deleted via `deleted_at`, per-root-category
  counter, codes like REC-00001). `unit_cases` does not exist.
- Assets: kind serialized|bulk|kit; kits hold child assets via
  `parent_kit_id`; soft-deleted via `deleted_at` + INV policy.
- Log: trigger function `public.log()` (renamed from audit_log), attached to
  assets, models, categories, locations, maintenance_* and numbered_units;
  NOT to projects/project_items. `LOG_ENTITIES` pills list those.

## Approaches

### Gear list shape

1. **Model-count-only lines** — every line is "N of a model". Rejected:
   cannot express "this laptop" or "kit KIT-00007", which the scan flow needs
   to anchor on.
2. **Asset-only lines with numbered units modeled as bulk assets** — rejected
   two ways: it reopens the settled decision that units never appear in
   Assets, and bulk rows carry no per-unit identity.
3. **Polymorphic lines: asset XOR model** — chosen. One `project_items` table,
   two reference columns, one CHECK constraint. Mirrors how `checkouts` must
   also grow, so the two stay symmetric.

### Load-out record

1. **One-click whole project** — the button marks every line out. Rejected as
   the primary record: the user's stated purpose is that scanning is the
   forgetting-prevention; a button can't catch the laptop left on the shelf.
2. **Scan stickered gear, click counts** — chosen. Scans record individual
   truth where stickers exist; counts cover what has no meaningful
   per-identity (XLR, loose receivers).
3. **Scan everything including units** — rejected explicitly by the user.

### Flight cases

1. **Cases as asset kits** — rejected: kits hold assets; units are not assets.
   Mixing units into the kit tree would undo the assets/units separation.
2. **Own `unit_cases` table with `case_id` on numbered_units** — chosen: a
   unit lives in at most one case (a plain nullable FK, no join table), the
   case owns a code + QR label, and a case scan is expanded by the app to the
   unit set the case currently holds.

### Case scan expansion (what one scan writes)

1. **One checkout row per case** (new `case_id` on checkouts) — rejected:
   units move between cases over time; a checkout referencing the case
   re-derives its contents from *today's* membership, so history breaks
   silently.
2. **One checkout row per unit, written in a batch** — chosen: a scan of a
   100-unit case writes 100 rows referencing `unit_id`. Exact under case
   re-shuffles, gives per-unit event history for free, and the volume is
   the same order the Log trigger already writes.

## The design

### Schema (one migration `0013_pm_projects.sql`)

```sql
-- project_items: a line is an asset OR a model count; subrent overflow.
alter table public.project_items
  alter column asset_id drop not null,
  add column model_id uuid references public.models(id) on delete restrict,
  add column subrent boolean not null default false,
  add constraint project_items_one_target
    check ((asset_id is null) <> (model_id is null));
create index project_items_model_idx on public.project_items(model_id);

-- checkouts: an asset, a specific unit, or a loose count of a model.
alter table public.checkouts
  alter column asset_id drop not null,
  add column unit_id uuid references public.numbered_units(id) on delete restrict,
  add column model_id uuid references public.models(id) on delete restrict,
  add column quantity integer,
  add column quantity_in integer,
  add constraint checkouts_one_target check (
    (asset_id is null)::int + (unit_id is null)::int + (model_id is null)::int = 1
  ),
  add constraint checkouts_qty_pos check (quantity is null or quantity > 0);

-- flight cases: a code, a QR, and the units that live inside.
create table public.unit_cases (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.numbered_units
  add column case_id uuid references public.unit_cases(id) on delete set null;
create index numbered_units_case_idx on public.numbered_units(case_id);

-- Log coverage for the two untriggered tables.
create trigger trg_log_projects after insert or update or delete on public.projects
  for each row execute function public.log();
create trigger trg_log_project_items after insert or update or delete on public.project_items
  for each row execute function public.log();

Job numbers: **`JOB-20261122-001`** — date + per-day counter, from the
`job_counters` table (same upsert pattern as the numbered-unit counters;
per-day so two projects on one day can't collide and the number reads
like the industry's date-stamped job orders). Server-assigned; PM cannot
type one. Case codes: same generator as every other code, `FLC-00001`.
Cases are INV-managed.

Project types are managed inline on the projects page (select + small
add-form, like category codes in Catalog) — no separate page.
```

-- clients: reusable records so a repeat job picks the same client again.
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact text,
  phone text,
  email text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.clients enable row level security;
create policy clients_pm_all on public.clients
  for all using (public.is_pm()) with check (public.is_pm());
create policy clients_read on public.clients
  for select using (auth.role() = 'authenticated');
create trigger trg_log_clients after insert or update or delete on public.clients
  for each row execute function public.log();

-- projects.client text becomes a proper client reference. The projects
-- table has never had UI, so the swap is clean — hand-typed rows, if any,
-- need their client names moved over first.
alter table public.projects
  add column client_id uuid references public.clients(id) on delete set null;
alter table public.projects drop column client;

-- assigned crew: only these techs can scan for the project.
create table public.project_assignments (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
alter table public.project_assignments enable row level security;
create policy assignments_pm_all on public.project_assignments
  for all using (public.is_pm()) with check (public.is_pm());
create policy assignments_tech_read on public.project_assignments
  for select using (user_id = auth.uid());
create policy assignments_inv_read on public.project_assignments
  for select using (public.is_inv());
create trigger trg_log_project_assignments
  after insert or update or delete on public.project_assignments
  for each row execute function public.log();

-- job numbers: JOB-20261122-001, date + per-day counter (industry style).
create table public.job_counters (
  day date primary key,
  last_number integer not null default 0
);

Availability vs committed quantities and the double-booking rule are
application-level queries (no new DB machinery):
- own unit/bulk line must fit: `owned(active) − Σ own-line quantities on
  projects whose window overlaps AND status not in (completed, cancelled)`.
- serialized/kit line blocked if the same asset appears on an overlapping,
  not-completed/cancelled project.

### Roles and RLS

- `projects`, `project_types`, `project_items`: PM gets full CRUD
  (PM policy `public.is_pm()`); **TECH and INV read everything** — every
  tech sees every project and who is responsible; assignment gates
  *scanning*, never visibility. `project_assignments` is readable by any
  authenticated user (that is what "who is responsible" is for).
- **Checkout ownership: project checkouts belong to the project, personal
  checkouts belong to the tech.** `user_id` records *who scanned*, never
  who may close the row. **Only techs assigned to the project (or INV) may
  scan for it** — every checkout function validates membership in
  `project_assignments`. Among assigned techs, any of them can check in
  what any of them scanned out (tech B loads back tech A's scans).
  TECH reads checkouts for projects they are assigned to, plus their own
  personal rows; PM reads checkouts on any project; INV reads all.
  TECH reads a project only if assigned to it.
- **"Already assigned" shows in the picker, not just as an error**: the
  add-line search marks any serialized/kit asset clashing with an
  overlapping job as "On JOB-… (dates)" and refuses it; count lines show
  "X available · Y already committed (jobs …)" with the overflow meant for
  a subrent line. The block is in the UI and revalidated in the action.
- `unit_cases`: INV full (cases are warehouse structure), PM/TECH read.
  `unit_cases` gets a Log trigger like every other table.
- `numbered_units.case_id`: INV writes membership; everyone reads.
- Existing `checkout_asset`/`checkin_asset` functions gain an optional
  `p_project uuid` parameter; new `checkout_case`/`checkin_case` batch over
  a case's active units; `confirm_count` writes model+quantity rows. All
  security definer, TECH/INV-executable, validating the project is real and
  not completed/cancelled.
- **Count check-in captures short returns**: the confirm-counts check-in
  takes a returned-quantity number (default = the out quantity) stored in
  `quantity_in`. A shortfall (quantity_in < quantity) leaves the row visibly
  short on the project page — it does not block anything, but the
  discrepancy is recorded instead of erased. This is the count-line half of
  "never miss one back".
- **Kits stay one row, trusted**: a kit scan records the kit only — its
  contents ride along, exactly as they do in INV today; no per-child
  checkout rows, no per-child prompts. The double-booking rule, however,
  sees through kit membership: when validating a line for asset X, the app
  also checks X's parent kit (walking `parent_kit_id`) against overlapping
  projects, so planning a kit's child loose on a clashing show is blocked,
  not just the kit itself.
- **Log exception, deliberate:** `checkouts` gets NO Log trigger. It is
  itself an event ledger and churns in hundreds of rows per case scan;
  master data (projects, project_items, unit_cases) is what the Log
  protects.

### Pages

- **`/pm` (open to PM, TECH and INV; PM-only controls render by role)**:
  Projects list (job, client, event, dates, status; search); new project
  form (type, **client picked from the clients table with an inline
  "add client"**, event, venue + address, load-in/out dates; job number
  auto); project detail: header info + status control + **Crew section
  (assign one or more techs, remove them)** + gear list — PM in charge is
  the PM who created the project (`created_by`), shown on the calendar and
  the detail page. Gear list UI: add-line form with a searchable picker
  over assets and models; each line shows qty, subrent checkbox,
  availability/overlap feedback ("already assigned to JOB-…"), remove.
  Status is a select the PM can set freely (no workflow engine).
- **`/pm/clients`**: client list (name, contact, phone, email), add and
  edit forms — no more typing the same client name by hand on every job.
- **`/pm/calendar` — the universal calendar, open to all three roles and
  linked from the INV nav, the PM nav and the TECH header**: a month grid
  (prev/next month) where each day lists a chip for every project whose
  load-in→load-out window covers it — chip text is job number + client or
  event name; the load-in day's chip is marked "in", the load-out day's
  "out". A day's chips carry the assigned techs and the PM in charge in
  their tooltip; clicking a chip opens the project detail (read-only for
  TECH/INV). One page answers "what's on, when, and who's on it".
- **`/tech` extension**: the tech sees **all** active projects (marked
  with "you're on it" for their own assignments) and can open any of them
  read-only; scanning works on the projects they are assigned to —
  stickered items via the search box (accepts scanned tags as today), case
  QRs (case search by code), "confirm counts" per line. Project progress
  display: `scanned X of Y stickered items · counts confirmed`. Check-in
  mirrors: scan items/cases back, confirm counts returned (with the
  returned-quantity input for short returns).
- **`/inv/cases` (INV)**: cases list, new case (name, notes; code auto),
  case detail: member units (add/remove units by code), QR/barcode label link
  mirroring the asset label page.
- Case label page `/inv/cases/[id]/label` copies the numbered-unit label
  page (title = case name, subtitle = unit count).

### What is left to the builder

- Exact picker UX for the add-line form (a text search with results is fine;
  no drag-drop).
- The verify prompt on case check-in is a confirm dialog with the expected
  count; it does not block.
- Wording of availability/subrent hints.
- Whether `/tech` lists projects by status `prep`/`on_site` or by date
  proximity — builder picks simplest that reads well.
- Component reuse: ConfirmAction for all destructive/status actions,
  StatusBadge, label page skeleton, btn classes; no new button styles.

## Consequences accepted in conversation

- Case contents drift is the operational risk; mitigated by the check-in
  verify prompt and editable membership, accepted as a habit problem, not a
  schema problem.
- A loose count line's units stay anonymous (that is what "click" means).
- Per-unit event history emerges from unit_id checkout rows; no borrower
  names are recorded anywhere.

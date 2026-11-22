# PM Projects & Warehouse Flow — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Projects a PM staffs with mixed gear (assets, kits, bulk counts, numbered-unit counts), a universal calendar, a client database, INV-managed flight cases, and a tech scan flow — scan stickered gear and cases, click counts — with subrent overflow and no double-booking.

**Architecture:** One migration adds the tables, columns, RLS and the security-definer functions; every write from PM/TECH goes through server actions that call those functions or respect the policies. Pure logic (window overlap, job-number formatting, calendar math) lives in small tested lib helpers; pages mirror the existing INV patterns.

**Tech Stack:** Next.js App Router server actions, TypeScript, Supabase Postgres + RLS, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-22-pm-projects-design.md` — read it first; this plan argues from it.

## Global Constraints

- Job numbers are server-assigned `JOB-YYYYMMDD-NNN` (per-day counter); PM never types one. Case codes reuse `generateAssetTag("FLC", n)` → `FLC-00001`.
- `project_items` line is exactly one of `asset_id` / `model_id` (DB CHECK); `checkouts` row is exactly one of `asset_id` / `unit_id` / `model_id` (DB CHECK).
- Subrent flag on a line bypasses availability checks; otherwise own count lines must fit window availability, and serialized/kit lines (including their parent kit) are blocked on overlapping windows of projects not completed/cancelled.
- Only techs in `project_assignments` (or INV) can scan for a project; every tech can *see* every project. PM in charge = `projects.created_by`.
- A case scan writes one checkout row per unit (`unit_id`), never a case-level row; case check-in closes open unit rows by current membership.
- Count check-in records `quantity_in`; a shortfall closes the row and stays visible. `quantity_in` may not exceed `quantity`.
- No hard delete anywhere; `checkouts` gets no Log trigger; `projects`, `project_items`, `clients`, `project_assignments`, `unit_cases` do.
- UI: `ConfirmAction` for every destructive/status change, existing `btn-*` classes, label pages copy the numbered-unit label skeleton, no back links, detail pages full width.
- User rules: never open a browser to test; never use ports 3000–3010; never create auth users; the user applies migrations by hand in the Supabase SQL editor.

## Review Focus

1. **Partial date windows** — a project with only load-in, only load-out, or neither must not clash-block everything nor match nothing: a set date with a missing one collapses to a single-day window; both missing never overlaps. Pinned by `lib/schedule.test.ts` (Task 2).
2. **Same asset twice on one project** — the add-line action must reject a duplicate line on the same project, not just cross-project clashes. Pinned in Task 6's action contract.
3. **Kit membership** — planning a kit's child while the parent kit is on an overlapping job must block; the clash query checks `{id, parent_kit_id}`. Pinned in Task 6's action contract.
4. **Count check-in overflow** — `quantity_in` greater than `quantity` is rejected by the function, equal/less closes the row. Pinned in Task 1's SQL CHECK and Task 9's action error mapping.
5. **Completed/cancelled projects are frozen** — add-line, crew changes and scan functions reject them; only status/venue edits work. Pinned in Task 5/6/9 action contracts.

---

### Task 1: Migration — PM schema, policies, functions

**Files:**
- Create: `supabase/migrations/0013_pm_projects.sql`
- Modify: `lib/types.ts`

**Interfaces:**
- Produces (DB): `clients`, `project_assignments`, `job_counters`, `case_counters`, `unit_cases` tables; `projects.client_id` (text column `client` dropped); `numbered_units.case_id`; `project_items.model_id`, `project_items.subrent`, CHECK `project_items_one_target`; `checkouts.unit_id`, `checkouts.model_id`, `checkouts.quantity`, `checkouts.quantity_in`, CHECKs `checkouts_one_target`, `checkouts_qty_pos`; `is_pm()`, `is_tech()` (exists from 0012); policies per spec; Log triggers on `projects`, `project_items`, `clients`, `project_assignments`, `unit_cases`; `next_job_number(p_day date) returns integer`; `next_case_number() returns integer`; replaced `checkout_asset(p_asset uuid, p_condition condition, p_notes text, p_project uuid default null)`, `checkin_asset(p_checkout uuid, p_condition condition, p_notes text)` (assignment-guarded), new `checkout_case(p_case uuid, p_project uuid)`, `checkin_case(p_case uuid, p_project uuid)`, `confirm_count_out(p_project uuid, p_model uuid, p_qty integer)`, `confirm_count_in(p_checkout uuid, p_qty_in integer)`; `grant execute` on the new functions to authenticated.
- Produces (TS): `lib/types.ts` gains `Client`, `ProjectAssignment`, `UnitCase`, `ProjectItem` gains `model_id: string | null; subrent: boolean`, `Checkout` gains `unit_id/model_id/quantity/quantity_in`, `Project` gains `client_id: string | null` and loses `client: string | null`; Database tables/functions entries for everything above so `.from("clients")` etc. type-check.

- [ ] **Step 1: Write the migration** — one file containing, in order: `is_pm()`; the five tables + `alter`s from the spec's schema block (clients, project_assignments + policies + trigger, job/case counters, unit_cases + trigger, projects client swap, numbered_units.case_id + index, project_items and checkouts polymorphic columns + CHECKs + indexes); PM/TECH/INV policies for projects, project_types, project_items, checkouts (TECH: project rows where assigned OR own personal rows; PM: all; INV: all), clients (PM all, authenticated read), unit_cases (INV all, authenticated read), projects (PM all, authenticated read — every tech sees every project); Log triggers for the five tables; then the seven functions exactly as spec'd — `checkout_asset` keeps its old 3-arg calls alive via `p_project uuid default null`, validates assignment when `p_project` is set, still works project-less for personal checkouts; `confirm_count_in` CHECKs `p_qty_in between 1 and quantity`; `checkin_*` close only rows with `checked_in_at is null`; `checkout_case` also flips its units to `status 'checked_out'`, `checkin_case` back to `'available'`.
- [ ] **Step 2: Update `lib/types.ts`** — types and Database entries listed in Interfaces; `Checkout.quantity_in: number | null`.
- [ ] **Step 3: Verify** — `npx next build 2>&1 | tail -5` compiles (existing code untouched, so it must); `npx eslint .` clean; `npm test` → 53 pass.
- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/0013_pm_projects.sql lib/types.ts
git commit -m "feat: PM schema - clients, assignments, cases, polymorphic lines"
```

- [ ] **Step 5: User applies 0013 in Supabase** — nothing later can be UI-tested until then; say so in the task report.

---

### Task 2: Pure helpers — windows, job numbers, calendar

**Files:**
- Create: `lib/schedule.ts`, `lib/schedule.test.ts`, `lib/jobs.ts`, `lib/jobs.test.ts`, `lib/calendar.ts`, `lib/calendar.test.ts`

**Interfaces:**
- `windowsOverlap(aIn: string | null, aOut: string | null, bIn: string | null, bOut: string | null): boolean` — `YYYY-MM-DD` strings; one null collapses to the other; both null → false; touching ranges (`a.out = b.in`) overlap.
- `formatJobNumber(day: string, n: number): string` — `("2026-11-22", 3)` → `"JOB-20261122-003"`.
- `monthGrid(year: number, month: number): (Date | null)[][]` — weeks of a month view, Monday-first, padded with `null`.
- `coversDay(loadIn: string | null, loadOut: string | null, day: Date): boolean` — same collapse rules as `windowsOverlap`.

- [ ] **Step 1: Write failing tests** — `windowsOverlap`: exact overlap, touching dates, one-sided nulls, both null, disjoint; `formatJobNumber` pads and strips dashes; `monthGrid(2026, 10)` (0-based November) starts Monday 2026-11-23... use a month whose first is mid-week and assert first/last cells; `coversDay` boundary days inclusive.
- [ ] **Step 2: Run** `npx vitest run lib/schedule.test.ts lib/jobs.test.ts lib/calendar.test.ts` → FAIL (no modules).
- [ ] **Step 3: Implement** the three modules — plain functions, no DB imports; collapse rule shared: `const in_ = aIn ?? aOut; const out = aOut ?? aIn`.
- [ ] **Step 4: Run** again → all pass; `npx eslint lib` clean.
- [ ] **Step 5: Commit**

```bash
git add lib/schedule.ts lib/schedule.test.ts lib/jobs.ts lib/jobs.test.ts lib/calendar.ts lib/calendar.test.ts
git commit -m "feat: window overlap, job number and calendar helpers"
```

---

### Task 3: PM shell, projects list, login redirect

**Files:**
- Create: `app/pm/layout.tsx`, `app/pm/nav.tsx`, `app/pm/page.tsx`
- Modify: `app/(auth)/actions.ts` (PM redirect), `app/inv/nav.tsx` + tech header links land in Task 10.

**Interfaces:**
- Produces: `/pm` layout gated `role === "PM" || "TECH" || "INV"` (mirrors `app/tech/layout.tsx` shell but with a sidebar nav on desktop like `/inv`); nav items: Projects `/pm`, Clients `/pm/clients`, Calendar `/pm/calendar`; `app/pm/page.tsx` lists all projects ordered by `load_in_date` (search by job_id/client join/event_name via `?q=`; columns: job, client, event, load-in, load-out, status badge, PM in charge).
- `getProfile()` from `@/lib/auth` supplies the role; projects read needs `profiles` join for created_by name (query `profiles(id, full_name)` separately and map, since `projects` has no relationship entry — add one in `lib/types.ts` only if supabase typing demands it; otherwise plain select of profiles).

- [ ] **Step 1: Layout + nav** — copy the `/tech` layout header pattern, add the nav; PM-only controls are decided per page by `profile.role === "PM"`.
- [ ] **Step 2: Projects list page** — empty-state copy ("No projects yet"); search like `/inv/devices` (`q` cleaned of `, % ( )`).
- [ ] **Step 3: Login redirect** — in `app/(auth)/actions.ts` add `if (role === "PM") redirect("/pm");` before the no-access fallback.
- [ ] **Step 4: Verify** — `npx next build`, `npx eslint .`, `npm test` clean.
- [ ] **Step 5: Commit** — `git add app/pm app/(auth)/actions.ts && git commit -m "feat: PM area shell and projects list"`

---

### Task 4: New project + create action

**Files:**
- Create: `app/pm/new/page.tsx`, `app/pm/actions.ts`
- Modify: `lib/types.ts` (Functions: `next_job_number`)

**Interfaces:**
- Produces: `createProject(formData: FormData): Promise<void>` — server action reading `client_id`, `project_type_id`, `event_name`, `load_in_date`, `load_out_date`, `venue`, `hall_name`, `address`, `city`, `postcode`, `notes`; calls rpc `next_job_number` with today's local date; formats via `formatJobNumber`; inserts; `revalidatePath("/pm")`; redirects to `/pm/projects/<id>`.
- Produces: `createProjectType(formData)` — name + code (≤12, `[A-Za-z0-9_-]`), inline add-form next to the type select, mirroring Catalog's category form; revalidates `/pm/new`.
- Page: client `<select>` of all clients + an inline "new client" mini-form posting `createClient` (Task 7 defines it; until then a plain select with the existing clients and `— none —`), project-type select fed by `project_types` ordered by name plus the inline add-form, date inputs, PM-only rendering.

- [ ] **Step 1: Action** — validate dates (`load_out >= load_in` when both set, `ValidationError` from `lib/validate.ts` style: readable redirect `?error=`), then the insert above.
- [ ] **Step 2: Page** — `form-stack` card, `form-actions` with Save; job number hint "assigned automatically".
- [ ] **Step 3: Verify** — build/lint/tests clean.
- [ ] **Step 4: Commit** — `git add app/pm/new app/pm/actions.ts lib/types.ts && git commit -m "feat: create projects with dated job numbers"`

---

### Task 5: Project detail — header, status, crew

**Files:**
- Create: `app/pm/projects/[id]/page.tsx`
- Modify: `app/pm/actions.ts`

**Interfaces:**
- Produces: `updateProject(formData)` (status select + venue fields, PM-only), `assignTech(formData)` (hidden `project_id` + `user_id`, PM-only, rejects completed/cancelled), `removeTech(formData)`.
- Page: `notFound()` on missing id; header shows job number (mono badge), client (linked model names via `clients` join), event, venue/address block, load-in/out, status `ConfirmAction`-backed status select for PM (read-only badge otherwise), PM in charge name, Crew card (assigned techs list with remove buttons; add select of `profiles` where `role = 'TECH'`), gear list renders in Task 6.

- [ ] **Step 1: Actions** — all three reject when the project's status is `completed` or `cancelled` (frozen rule) and revalidate `/pm` + the detail path.
- [ ] **Step 2: Page** — `StatusBadge`-style pill for the six statuses (small local map or reuse pattern); TECH/INV see everything, action buttons render only for PM.
- [ ] **Step 3: Verify** — build/lint/tests clean.
- [ ] **Step 4: Commit** — `git add "app/pm/projects/[id]" app/pm/actions.ts && git commit -m "feat: project detail with status and crew assignment"`

---

### Task 6: Gear list — add/remove lines with clash + availability

**Files:**
- Modify: `app/pm/projects/[id]/page.tsx`, `app/pm/actions.ts`

**Interfaces:**
- Produces: `addProjectLine(formData)` — fields `project_id`, `asset_id?`, `model_id?`, `quantity` (default 1), `subrent` (`"on"` or absent), `notes`; validates: exactly one of asset/model; project not frozen; quantity 1–10000; **duplicate rejection** (same asset_id, or same model_id when both non-subrent, on the same project); **clash rule** for non-subrent asset lines — load `assets(id, parent_kit_id, kind)` for the target, then query `project_items` joined to projects where `asset_id in (id, parent_kit_id)`, windows overlap (`windowsOverlap` on the two projects' dates), other project status not `completed`/`cancelled` → reject with `Already on JOB-… (dates)`; **availability rule** for non-subrent model lines — active unit count (`deleted_at is null`) minus Σ non-subrent `project_items.model_id` quantities on overlapping non-frozen projects must be ≥ quantity, else reject with `Only N free on these dates — put the rest on a subrent line`; non-subrent asset lines of `kind = 'bulk'` check `assets.quantity` the same way; subrent lines skip both checks.
- Produces: `removeProjectLine(formData)` — `ConfirmAction`, PM-only.
- Page: "Gear" card listing lines (asset name/make or model make+name, qty, subrent badge, notes, remove for PM) with a "scan status" column filled by Task 9; add-line form = text search (`?lineq=`) over assets (`asset_tag/name/serial ilike`, kind any, not deleted) and models (`name/make ilike`) rendered as grouped result rows with an Add button each; each result row for an asset already clashing shows `On JOB-…` and refuses.

- [ ] **Step 1: Implement `addProjectLine`** with the validation order above; every rejection redirects with `?error=` carrying the exact messages.
- [ ] **Step 2: Implement `removeProjectLine`** and render lines.**
- [ ] **Step 3: Picker UI** — one form per result row (hidden ids + qty input + subrent checkbox), server-rendered search only; no client component needed.
- [ ] **Step 4: Verify** — build/lint/tests clean; review-focus cases 2, 3, 5 are exercised by re-reading the action's queries in this step (documented in the task report).
- [ ] **Step 5: Commit** — `git add "app/pm/projects/[id]" app/pm/actions.ts && git commit -m "feat: gear list with clash blocking and subrent overflow"`

---

### Task 7: Clients page

**Files:**
- Create: `app/pm/clients/page.tsx`
- Modify: `app/pm/actions.ts`, `app/pm/new/page.tsx`

**Interfaces:**
- Produces: `createClient(formData)` (name required ≤120, contact/phone/email/notes optional), `updateClient(formData)` (inline edit per row, PM-only).
- Page: list (name, contact, phone, email, notes), add form, inline edit rows mirroring the Locations page patterns; TECH/INV read-only.

- [ ] **Step 1: Actions** — revalidate `/pm/clients` and `/pm`.
- [ ] **Step 2: Page + wire the new-project client select** to live data plus an "add client" link to this page.
- [ ] **Step 3: Verify** — build/lint/tests clean.
- [ ] **Step 4: Commit** — `git add app/pm/clients app/pm/actions.ts app/pm/new && git commit -m "feat: client database"`

---

### Task 8: Flight cases (INV)

**Files:**
- Create: `app/inv/cases/page.tsx`, `app/inv/cases/actions.ts`, `app/inv/cases/[id]/page.tsx`, `app/inv/cases/[id]/label/page.tsx`
- Modify: `app/inv/nav.tsx` (item after Numbered units), `lib/types.ts` (Functions: `next_case_number`)

**Interfaces:**
- Produces: `createCase(formData)` (name required; code = `generateAssetTag("FLC", rpc("next_case_number"))`), `updateCase(formData)` (name/notes), `setUnitCase(formData)` (move one unit to a case by typed unit code, or remove with empty `case_id`).
- Pages: cases list (code, name, unit count); case detail (members table with remove buttons; add-by-code input; label links `?format=qr|barcode`); label page copies `app/inv/devices/[id]/label/page.tsx` with title = case name, subtitle = `N units`.

- [ ] **Step 1: Actions** — unit lookup by typed code (`eq("code", …).is("deleted_at", null)`) with readable "not found" errors; revalidate case paths.
- [ ] **Step 2: Pages + label** — mirror existing patterns; nav icon: a rounded rectangle with a handle (any simple stroke shape in the existing icon style).
- [ ] **Step 3: Verify** — build/lint/tests clean.
- [ ] **Step 4: Commit** — `git add app/inv/cases app/inv/nav.tsx lib/types.ts && git commit -m "feat: flight cases with unit membership and labels"`

---

### Task 9: Tech scan console

**Files:**
- Create: `app/tech/projects/[id]/page.tsx`
- Modify: `app/tech/page.tsx`, `app/tech/actions.ts`, `app/pm/projects/[id]/page.tsx` (scan status column)

**Interfaces:**
- Consumes: DB functions from Task 1.
- Produces: `techCheckoutAsset(formData)` (hidden `asset_id`, `project_id`, condition select, notes → rpc `checkout_asset` with `p_project`), `techCheckinAsset(formData)` (same via `checkin_asset`), `techCheckoutCase(formData)` (case code or id → rpc `checkout_case`), `techCheckinCase(formData)`, `confirmCountOut(formData)` (hidden `project_id`, `model_id`, qty input, subrent shown read-only), `confirmCountIn(formData)` (checkout id + returned-qty input defaulting to out qty).
- `app/tech/page.tsx`: top section becomes "Active projects" (status `prep`/`on_site`, or any non-completed/cancelled ordered by load_in) each linking to the console; personal check-in/out from Task 12's earlier build stays below.
- Console page: project header (job, dates, status), crew line ("you're on it" or read-only notice), three blocks — **Scan items** (search box as today: tag/serial search over live assets; each hit shows Check out or, if it has an open checkout row on this project, Check in), **Scan cases** (code search over `unit_cases`, Check out/Check in per case with expected unit count shown on the check-in dialog), **Counts** (project_items model lines with a qty input and Confirm out / Confirm in returning the open row's out qty), and a progress line `scanned X of Y stickered items · counts confirmed`.

- [ ] **Step 1: Actions** — map rpc errors to the friendly strings ("You're not assigned to this project", "That case is empty", "Can't return more than went out"); every action revalidates the console path.
- [ ] **Step 2: Console page** — read `project_items`, open `checkouts` for the project (assignment policies already scope reads), compute progress: stickered lines = asset lines (qty 1 each) — scanned = open+closed checkout rows for those asset_ids; count lines confirmed when an open/closed model row exists with `quantity ≥ line qty`.
- [ ] **Step 3: Wire the PM gear list scan-status column** from the same math (PM reads all checkouts).
- [ ] **Step 4: Verify** — build/lint/tests clean.
- [ ] **Step 5: Commit** — `git add app/tech "app/pm/projects/[id]" && git commit -m "feat: tech scan console for projects, cases and counts"`

---

### Task 10: Universal calendar

**Files:**
- Create: `app/pm/calendar/page.tsx`
- Modify: `app/inv/nav.tsx`, `app/pm/nav.tsx`, `app/tech/layout.tsx` (header link)

**Interfaces:**
- Consumes: `monthGrid`, `coversDay` from Task 2.
- Produces: `/pm/calendar?month=YYYY-MM` — month grid (prev/next links), each day cell lists chips for projects whose window covers the day (`coversDay(load_in, load_out, day)`); chip = job number + client/event name, links to `/pm/projects/<id>`, title attribute `PM <name> · <tech names>`; load-in day chip carries a small "in" tag, load-out day "out".

- [ ] **Step 1: Page** — fetch all projects in ±1 month of the view (single `.gte/.lte` on load_in/load_out union or simply fetch non-cancelled/completed and filter in memory with `coversDay` — simplest wins), plus one `profiles` fetch for PM/crew names and one `project_assignments` fetch.
- [ ] **Step 2: Links** — INV nav + PM nav + TECH header link to `/pm/calendar`.
- [ ] **Step 3: Verify** — build/lint/tests clean.
- [ ] **Step 4: Commit** — `git add app/pm/calendar app/inv/nav.tsx app/pm/nav.tsx app/tech/layout.tsx && git commit -m "feat: universal project calendar"`

---

### Task 11: Whole-slice verification

- [ ] **Step 1:** `npx next build` → no type errors. **Step 2:** `npx eslint .` → clean. **Step 3:** `npm test` → all pass (53 + Task 2's new tests).
- [ ] **Step 4:** Report what only the user can check: apply 0013 (if not yet), create a client and a project, assign a tech, try booking the same laptop on overlapping jobs (expect the block), plan 250 receivers with 200 in stock (expect the subrent hint), scan flow as the tech, scan a case, short-return a count, open the calendar.
- [ ] **Step 5:** Commit any fixups; do NOT `git add -A` — the tree still holds the user's unrelated WIP (old devices-module deletions, PRODUCT.md, todo.md).

---

## Notes for every task

- Commit only the files each task lists; the working tree contains the user's unrelated pending deletions (old devices module, `0006_devices.sql`, PRODUCT.md, todo.md) that must never be committed by us.
- Every page/action follows existing conventions: server components, `createServerClient()`, `?error=` redirect banners, `ConfirmAction` for destructive/status changes, no new button styles, no back links, full-width detail pages.

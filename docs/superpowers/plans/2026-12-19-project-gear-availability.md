# Project Gear Availability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One shared availability calculation shows and enforces what is free on a project's dates for serialized, bulk and numbered gear, including the jobs holding the rest.

**Architecture:** Pure window/claim helpers in `lib/availability.ts` and `lib/schedule.ts`, one batch loader `lib/queries/project-availability.ts`, and callers in the project gear page, server actions and Availability page. No schema change.

**Tech Stack:** Next.js 16 server components / server actions, Supabase JS, Vitest, Tailwind classes already in `app/globals.css`.

**Spec:** `docs/superpowers/specs/2026-12-19-project-gear-availability-design.md`

## Global Constraints

- Hold window: `load_in_date` → `load_out_date`, falling back to the matching event date when a load date is missing; both missing stays an all-dates hold (`start: null, end: null`).
- Active hold statuses: every `ProjectStatus` except `completed` and `cancelled`.
- `subrent = true` lines never create or consume owned-stock claims.
- Unavailable stock (`in_repair`, `missing`, `retired`) is never bookable; deleted rows are hidden by RLS.
- Free for adding = max(0, bookable total − other overlapping claims − own current allocation). Editing a count line replaces its own quantity, so only other claims count against it.
- Add table row copy: `Free N` plus compact `X on JOB-…` claims text; zero-free rows stay visible with Add/tick disabled and action text `None free`; own duplicate rows keep `Already in project` / `N in project`.
- Server actions must re-check the same rule; serialized-by-model requests that exceed free are rejected with zero inserts and an error naming the free count and holding jobs.
- Date moves that create any clash or over-allocation are rejected on the date field with the conflicting job named.
- Do not touch/commit `components/line-form.tsx` or `todo.md` (user working files). Use the same Tailwind classes and existing components; no new UI library or schema migration.
- Vitest has no path-alias config: tests import `./relative`; app code uses `@/`.

## Review Focus

- A project with only event dates (no load-in/load-out) must still conflict with an overlapping event on those event dates, and with all dates if it has no dates at all.
- A completed or cancelled project must release its claims immediately on the next query, and a soft-deleted project must not appear through the `projects(...)` join.
- A kit booked through a child asset (or a child booked through its parent kit) must block at every nesting depth, and the UI row and server error must name the same holding job.
- Two lines/requests trying to take the same last unit: the second server-side write must not insert > free even if its form quantity is stale; only one line may hold the requested free count.
- A bulk/numbered line already in the project must not block itself: editing its quantity is capped by stock minus other projects only, and `Already in project` must not prevent the edit dialog.

---

### Task 1: Pure availability rules and hold window

**Files:**
- Modify: `lib/schedule.ts`
- Modify: `lib/schedule.test.ts`
- Modify: `lib/availability.ts`
- Modify: `lib/availability.test.ts`

**Interfaces:**
- Consumes: existing `windowsOverlap`, `freeStock`.
- Produces:
  - `lib/schedule.ts`: `export type HoldWindow = { start: string | null; end: string | null };` and `export function holdWindow(project: { load_in_date: string | null; load_out_date: string | null; event_start_date?: string | null; event_end_date?: string | null }): HoldWindow`.
  - `lib/availability.ts`: `export type AvailabilityClaim = { jobId: string; loadIn: string | null; loadOut: string | null; quantity: number };`
  - `export type ClaimProjectRow = { job_id: string; status: ProjectStatus | string; load_in_date: string | null; load_out_date: string | null; event_start_date: string | null; event_end_date: string | null };`
  - `export type ClaimSourceRow = { quantity: number; projects: ClaimProjectRow | null };`
  - `export type ClaimKey = "asset_id" | "model_id";` and `export type KeyedClaimRow = ClaimSourceRow & { asset_id?: string | null; model_id?: string | null };`
  - `export function isHoldingStatus(status: ProjectStatus | string): boolean`
  - `export function claimMatchesWindow(row: ClaimSourceRow, window: HoldWindow): boolean`
  - `export function summarizeClaims(rows: ClaimSourceRow[], window: HoldWindow): AvailabilityClaim[]`
  - `export function mergeClaims(...groups: AvailabilityClaim[][]): AvailabilityClaim[]`
  - `export function groupClaimsByKey(rows: KeyedClaimRow[], key: ClaimKey, window: HoldWindow): Map<string, AvailabilityClaim[]>`
  - `export function claimedQuantity(claims: AvailabilityClaim[]): number`
  - `export function claimBreakdown(claims: AvailabilityClaim[]): string`
  - `export function projectFree(totalBookable: number, claimedElsewhere: number): number`
  - `export function addableFree(totalBookable: number, claimedElsewhere: number, ownAllocated: number): number`

- [ ] **Step 1: Write failing tests for the new pure helpers**

Add to `lib/schedule.test.ts`:
- `holdWindow` uses load dates when present.
- `holdWindow` falls back to `event_start_date` / `event_end_date` independently when a load date is missing, and collapses one missing side to the other.
- `holdWindow` returns `{ start: null, end: null }` with no dates, and `windowsOverlap` with that result is still true against any window.

Add to `lib/availability.test.ts` tests asserting:
- `isHoldingStatus` is false for `completed` and `cancelled`, true for `draft`, `confirmed`, `prep`, `on_site`.
- `summarizeClaims` ignores `projects: null`, `completed`, `cancelled`, and non-overlapping windows; it groups multiple rows of the same `job_id` into one claim and sums quantities; it honours event-date fallback on a claim project.
- `mergeClaims` combines same-job claims across lists and leaves different jobs separate.
- `groupClaimsByKey` groups by `asset_id` or `model_id`, skips null keys, and returns an empty map for an empty row list.
- `claimedQuantity` sums quantities; `claimBreakdown` returns `"2 on JOB-A, 1 on JOB-B"` and `""` for empty.
- `projectFree(3, 2) === 1`, `projectFree(3, 5) === 0`; `addableFree(3, 1, 1) === 1`, `addableFree(3, 4, 1) === 0`.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run lib/schedule.test.ts lib/availability.test.ts`
Expected: FAIL — missing exports/functions (`holdWindow`, `summarizeClaims`, etc.).

- [ ] **Step 3: Implement the helpers**

`lib/schedule.ts`:
- `holdWindow(project)`: `start = project.load_in_date ?? project.event_start_date ?? null`, `end = project.load_out_date ?? project.event_end_date ?? null`; if both null return `{ start: null, end: null }`; return `{ start: start ?? end, end: end ?? start }`.

`lib/availability.ts`:
- `isHoldingStatus(status)` returns `status !== "completed" && status !== "cancelled"`.
- `claimMatchesWindow(row, window)`: row has non-null `projects`, `isHoldingStatus(projects.status)`, and `windowsOverlap(window.start, window.end, other.start, other.end)` where `other = holdWindow(row.projects)`.
- `summarizeClaims(rows, window)`: filter with `claimMatchesWindow`; fold into a `Map<job_id, AvailabilityClaim>` preserving first claim's `loadIn`/`loadOut` and summing `quantity`; return values.
- `mergeClaims(...groups)`: fold all claims by `jobId`, sum quantity; preserve first dates.
- `groupClaimsByKey(rows, key, window)`: group rows by non-null `row[key]`, call `summarizeClaims` on each group; return map.
- `claimedQuantity`, `claimBreakdown` (`claims.map((c) => \`${c.quantity} on ${c.jobId}\`).join(", ")`), `projectFree` and `addableFree` as `Math.max(0, ...)`.
- Keep existing `freeStock` unchanged; add any needed type imports (`HoldWindow`, `windowsOverlap`, `ProjectStatus`).

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run lib/schedule.test.ts lib/availability.test.ts`
Expected: PASS (all existing + new tests).

- [ ] **Step 5: Commit**

```bash
git add lib/schedule.ts lib/schedule.test.ts lib/availability.ts lib/availability.test.ts
git commit -m "feat: add pure availability window and claim rules"
```

---

### Task 2: Shared claims loader

**Files:**
- Create: `lib/queries/project-availability.ts`

**Interfaces:**
- Consumes: `holdWindow`/`HoldWindow` from `@/lib/schedule`; `groupClaimsByKey`, `AvailabilityClaim`, `KeyedClaimRow` from `@/lib/availability`; `createServerClient` from `@/lib/supabase/server`; `fetchAllRows` from `@/lib/supabase/fetch-all`.
- Produces:
  - `export type ClaimScope = { assetIds?: string[]; modelIds?: string[] };`
  - `export type WindowClaims = { byAsset: Map<string, AvailabilityClaim[]>; byModel: Map<string, AvailabilityClaim[]> };`
  - `export async function loadClaimsForWindow(window: HoldWindow, scope: ClaimScope, excludeProjectId?: string | null): Promise<WindowClaims>`

- [ ] **Step 1: Implement the loader**

In `lib/queries/project-availability.ts`:
- Create the server client once.
- Deduplicate and chunk both ID lists in batches of 100; skip a key query when its list is empty.
- For each asset chunk: `supabase.from("project_items").select("asset_id, quantity, projects(job_id, status, load_in_date, load_out_date, event_start_date, event_end_date)").eq("subrent", false).in("asset_id", chunk).order("id").range(from, to)`, adding `.neq("project_id", excludeProjectId)` when `excludeProjectId` is set. Use `fetchAllRows`; throw `error` if returned.
- Do the same for `model_id` chunks selecting `model_id`.
- Return `byAsset = groupClaimsByKey(assetRows, "asset_id", window)` and `byModel = groupClaimsByKey(modelRows, "model_id", window)`.

- [ ] **Step 2: Typecheck**

Run: `npm run typecheck`
Expected: PASS (no new errors).

- [ ] **Step 3: Commit**

```bash
git add lib/queries/project-availability.ts
git commit -m "feat: add shared project claims loader"
```

---

### Task 3: Gear page and Add gear table show claims and limit quantities

**Files:**
- Modify: `app/pm/projects/[id]/page.tsx` (GearSection props around line 553)
- Modify: `app/pm/projects/[id]/gear.tsx`
- Modify: `components/gear-add-table.tsx`
- Modify: `lib/serialized-grouping.test.ts` (pin claimed-asset exclusion through `skipIds`)

**Interfaces:**
- Consumes: `holdWindow`; `loadClaimsForWindow`, `WindowClaims`; `groupSerializedAssets` existing `skipIds` parameter; `kitFamily` from `@/lib/kits`; `claimedQuantity`, `mergeClaims`, `projectFree`, `addableFree`, `claimBreakdown`, `AvailabilityClaim`.
- Produces:
  - `GearSection` project prop includes `event_start_date: string | null; event_end_date: string | null`.
  - `GearAddRow` gains `claims?: { jobId: string; quantity: number }[];` (extra `loadIn`/`loadOut` fields from `AvailabilityClaim` are allowed by structural typing, or map to `{jobId, quantity}` explicitly).
  - Add table rows with `free === 0` are rendered, disabled and show action text `None free`; claims render under Free as e.g. `2 on JOB-20261219-001`.

- [ ] **Step 1: Pass event dates into GearSection**

In `app/pm/projects/[id]/page.tsx`, include `event_start_date: project.event_start_date` and `event_end_date: project.event_end_date` in the `project` object passed to `<GearSection>`. In `gear.tsx` extend the prop type with both nullable fields; compute `const window = holdWindow(project)`.

- [ ] **Step 2: Replace duplicated claim queries in `gear.tsx`**

After `assetMatches`, `modelMatches`, `onProjectAssetIds`, `onProjectNumberedModels` and `onProjectSerializedByModel` are known:
- Build kit families for candidate kits using `kitFamily(hit.id, assetBrowse.data)`; the existing `assetBrowse.data` query already selects `id, parent_kit_id`.
- Collect `assetIds`: every candidate asset id, plus every descendant/ancestor id in a candidate kit family; collect `modelIds`: every `modelMatches` model id.
- Call `const claims = await loadClaimsForWindow(window, { assetIds, modelIds }, project.id)` once.
- Remove the old `bulkCommitted`, `modelCommitted`, `bookedById`, `clashByCandidate`, `childToKit` and per-type `used` query blocks and their `fetchAllRows` calls; keep own-line queries and unit counts.

Compute values from `claims`:
- Helper `assetClaims(id) = claims.byAsset.get(id) ?? []`, `modelClaims(id) = claims.byModel.get(id) ?? []`, `claimsQty(list) = claimedQuantity(list)`.
- Own allocation maps from `lines`: `ownAssetQty` sum `line.quantity` for own non-subrent `asset_id`; `ownModelQty` sum for own non-subrent `model_id`.
- Gear-list `lineFree` (project-level stock, own included): bulk = `projectFree(asset.status === "available" ? asset.quantity : 0, claimsQty(assetClaims(asset_id)))`; numbered model = `projectFree(unitCount, claimsQty(modelClaims(model_id)))`.
- Bulk add rows: `total = hit.status === "available" ? (hit.quantity ?? 0) : 0`, `free = addableFree(total, claimsQty(assetClaims(hit.id)), ownAssetQty.get(hit.id) ?? 0)`, `maxQty = free`, `claims = assetClaims(hit.id)`.
- Numbered model add rows: `free = addableFree(unitCount, claimsQty(modelClaims(model.id)), ownModelQty.get(model.id) ?? 0)`, `maxQty = free`, `claims = modelClaims(model.id)`.
- Serialized groups:
  - Build `claimedIds = new Set` of asset ids whose `claims.byAsset` list is non-empty.
  - Call `groupSerializedAssets(assetMatches.filter((hit) => hit.kind === "serialized"), new Set([...onProjectAssetIds, ...claimedIds]))`; `row.available` is now addable free.
  - Do not filter out groups with `available === 0`; include all serialized model groups.
  - Group row `free = row.available`, `maxQty = row.available`, `already = onProjectSerializedByModel.get(modelId) ?? 0`, `inProject: false` (the Free 0 state disables it; own count is shown by `already`), and `claims = mergeClaims(...all model asset ids' claims)` aggregated per job.
- Single assets (kits, bulk, serialized without model):
  - Kit/serialized clash: first job id among `claims.byAsset` entries for all ids in the kit family (or the asset itself); set `clash` to that `jobId`. Bulk rows keep `clash: null` and show claims via `claims`.
  - `inProject` stays `onProjectAssetIds.has(hit.id)`; `fixedQty` stays `hit.kind !== "bulk"`.
- Remove `displayableAssets`/`displayableModels` free>0 filtering so zero-free bulk/numbered/group rows remain visible. Pagination totals now include them.

- [ ] **Step 3: Update `components/gear-add-table.tsx`**

- Add `claims?: { jobId: string; quantity: number }[];` to `GearAddRow`.
- Change `canAdd` to `!row.clash && !row.inProject && (row.free == null || row.free > 0)`.
- In the Free cell, under the existing badge/`N in project` text, render when `row.claims?.length`: a `block text-[11px] leading-tight text-muted` line using `claimBreakdown(row.claims)` (e.g. `2 on JOB-20261219-001`).
- In the action cell after `row.clash` and `row.inProject`, handle `row.free === 0` with a muted badge/text `None free` instead of `LineForm`. (Rows with `free === null` for fixed single assets keep `LineForm` unless clash/inProject.)
- Keep selection/picks from ticking disabled rows, and keep existing `maxQty` clamping so a user cannot type above free.

- [ ] **Step 4: Pin claimed-asset exclusion in a pure test**

Extend `lib/serialized-grouping.test.ts`: two available assets of one model, one id in `skipIds` (owned/claimed) gives `available: 1`; both in `skipIds` gives `available: 0` while the model group row still exists.

- [ ] **Step 5: Run tests, typecheck and lint**

Run: `npx vitest run lib/serialized-grouping.test.ts && npm run typecheck && npm run lint`
Expected: PASS with no type/lint errors.

- [ ] **Step 6: Commit**

```bash
git add "app/pm/projects/[id]/page.tsx" "app/pm/projects/[id]/gear.tsx" components/gear-add-table.tsx lib/serialized-grouping.test.ts
git commit -m "feat: show project claims and cap gear add counts"
```

---

### Task 4: Server add/edit actions enforce the shared availability rule

**Files:**
- Modify: `app/pm/actions.ts`

**Interfaces:**
- Consumes: `holdWindow` from `@/lib/schedule`; `loadClaimsForWindow`; `claimedQuantity`, `claimBreakdown`, `addableFree`, `projectFree`, `mergeClaims` from `@/lib/availability`; existing `loadKitFamily`, `identity` form helpers, `formatDate`.
- Produces: no exported API changes; `addProjectLine` and `updateProjectLine` use the shared rule. Existing `committedOnWindowFor` inline helper is removed. Serialized-model add rejects over-requests with zero inserts; error includes `Only N free on these dates — <claims breakdown>.`

- [ ] **Step 1: Update `addProjectLine` to use the shared loader**

Project lookup: select `id, status, load_in_date, load_out_date, event_start_date, event_end_date`; compute `const window = holdWindow(project)`.

- `serialized_model_id` branch:
  - Keep fetching top-level available candidates ordered by `asset_tag`/`id` and excluding `alreadyOnProject`.
  - Call `loadClaimsForWindow(window, { assetIds: candidates.map((a) => a.id) }, projectId)`.
  - `eligible = candidates.filter((a) => !(claims.byAsset.get(a.id)?.length))`, capped at `wanted = Math.min(quantity, 100)`.
  - If `eligible.length < wanted` (including 0), return `{ error: \`Only ${eligible.length} free on these dates${breakdown ? \` — ${breakdown}\` : " — put the rest in the sub-rented section below"}.\` }` with `breakdown = claimBreakdown(mergeClaims(...candidates.map(a => claims.byAsset.get(a.id) ?? [])))`; do not insert anything.
  - Otherwise insert the first `wanted` eligible assets as individual `project_items` rows and return the existing receipt format (`N gear items added · first … last`). Remove `serializedPartialError` usage from this branch; no partial insert path.
- Asset branch (`assetId && !subrent`):
  - Keep the unavailable-status rejection and `asset.kind` branches.
  - For `serialized`/`kit`: get `familyIds = await loadKitFamily(supabase, asset.id)`; call `loadClaimsForWindow(window, { assetIds: [...familyIds] }, projectId)`; find first claim across `claims.byAsset` entries; if found return `Already on ${claim.jobId} (${formatDate(claim.loadIn) ?? "?"} → ${formatDate(claim.loadOut) ?? "?"}).`
  - For `bulk`: fetch asset select including `status`; call `loadClaimsForWindow(window, { assetIds: [assetId] }, projectId)`; `total = asset.status === "available" ? (asset.quantity ?? 0) : 0`; `list = claims.byAsset.get(assetId) ?? []`; `free = projectFree(total, claimedQuantity(list))`; if `free < quantity` return `Only ${free} in stock on these dates${breakdown ? \` — ${breakdown}\` : ""} — put the rest in the sub-rented section below.` (Use the same wording pattern as existing; include `claimBreakdown(list)` when non-empty.)
- Numbered model branch (`modelId && !subrent`):
  - Keep the `numbered_units` count query.
  - Call `loadClaimsForWindow(window, { modelIds: [modelId] }, projectId)`; `list = claims.byModel.get(modelId) ?? []`; `free = projectFree(own ?? 0, claimedQuantity(list))`; if `free < quantity` return `Only ${free} free on these dates${breakdown ? \` — ${breakdown}\` : ""} — put the rest in the sub-rented section below.`
- Remove `committedOnWindowFor` and its local wrapper when no callers remain.

- [ ] **Step 2: Update `updateProjectLine` to use the shared loader**

Project lookup includes `event_start_date, event_end_date`; compute `window = holdWindow(project)`.

- Bulk branch (asset exists, kind not serialized/kit, `quantity !== line.quantity`): select status too; `total = asset.status === "available" ? (asset.quantity ?? 0) : 0`; `claimsList = (await loadClaimsForWindow(window, { assetIds: [line.asset_id] }, projectId)).byAsset.get(line.asset_id) ?? []`; `free = projectFree(total, claimedQuantity(claimsList))`; reject if `free < quantity` with field `"quantity"` and error `Only ${free} in stock on these dates${breakdown ? \` — ${breakdown}\` : ""} — put the rest in sub-rent.` (Own line replaced, so no own subtraction.)
- Numbered model branch: keep own unit count; claims via `loadClaimsForWindow(window, { modelIds: [line.model_id] }, projectId)`; `free = projectFree(own ?? 0, claimedQuantity(list))`; reject if `free < quantity` with `Only ${free} free on these dates... — put the rest in sub-rent.`
- Serialized/kit branch stays one quantity; no change.

- [ ] **Step 3: Run the gate**

Run: `npm run typecheck && npm run lint && npx vitest run lib/availability.test.ts lib/schedule.test.ts`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add app/pm/actions.ts
git commit -m "feat: enforce shared gear availability on add and edit"
```

---

### Task 5: Date moves are refused when they create clashes or shortages

**Files:**
- Modify: `app/pm/actions.ts` (update `updateProject`; replace/extend `serializedClashOnWindow` with a window-wide check)

**Interfaces:**
- Consumes: `holdWindow`, `loadClaimsForWindow`, `claimedQuantity`, `claimBreakdown`, `projectFree`, `mergeClaims`, existing `kitFamily`/`loadKitFamily`.
- Produces: internal helper `async function windowClashOnMove(supabase, project: { id: string; load_in_date: string | null; load_out_date: string | null; event_start_date: string | null; event_end_date: string | null }): Promise<string | null>` returning the first error message or `null`; `updateProject` returns `{ field: "load_in_date", error }` when it returns a message.

- [ ] **Step 1: Compute the effective new window in `updateProject`**

Read `currentWindow` with `load_in_date, load_out_date, event_start_date, event_end_date`. Compute next values:
- `nextIn = loadIn !== undefined ? loadIn : toMinute(currentWindow?.load_in_date)`
- `nextOut = loadOut !== undefined ? loadOut : toMinute(currentWindow?.load_out_date)`
- `nextEventStart = eventStart !== undefined ? eventStart : currentWindow?.event_start_date ?? null`
- `nextEventEnd = eventEnd !== undefined ? eventEnd : currentWindow?.event_end_date ?? null`
- Compute `windowChanged` by comparing the old effective window `holdWindow(currentWindow)` with the new `holdWindow({ load_in_date: nextIn, load_out_date: nextOut, event_start_date: nextEventStart, event_end_date: nextEventEnd })` (start or end differs), so editing event dates on a project with no load dates also revalidates. When changed, call `windowClashOnMove(supabase, { id, load_in_date: nextIn, load_out_date: nextOut, event_start_date: nextEventStart, event_end_date: nextEventEnd })` (which uses `holdWindow` on these values). On message return `{ field: "load_in_date", error: message }`.

- [ ] **Step 2: Implement `windowClashOnMove`**

- Load own non-subrent lines: `project_items.select("asset_id, model_id, quantity").eq("project_id", id).eq("subrent", false)`.
- Collect own asset IDs and model IDs. If none, return null.
- For asset lines, load their asset `id, kind, quantity, status` (and compute kit families via `kitFamily` using the full live asset parent map as existing code did; do not use only immediate children). For model lines, count bookable `numbered_units` per model (`status in ["available","checked_out"]`, `deleted_at is null`).
- `const window = holdWindow({ load_in_date, load_out_date, event_start_date, event_end_date })`; call `loadClaimsForWindow(window, { assetIds: all own asset ids ∪ all kit family ids, modelIds: own model ids }, id)` once.
- For each own serialized/kit asset line: if any family member has claims, return `Already on ${claim.jobId} (${formatDate(claim.loadIn) ?? "?"} → ${formatDate(claim.loadOut) ?? "?"}).`
- For each own bulk line: `total = asset.status === "available" ? asset.quantity : 0`; `list = claims.byAsset.get(asset_id) ?? []`; `free = projectFree(total, claimedQuantity(list))`; if `line.quantity > free`, return `Only ${free} in stock on these dates${breakdown ? \` — ${breakdown}\` : ""} — reduce this line or sub-rent the rest.`
- For each own numbered-model line: `total = unitCount`; `list = claims.byModel.get(model_id) ?? []`; `free = projectFree(total, claimedQuantity(list))`; if `line.quantity > free`, return `Only ${free} free on these dates${breakdown ? \` — ${breakdown}\` : ""} — reduce this line or sub-rent the rest.`
- Return null if all fit. Remove the old `serializedClashOnWindow` once replaced and remove imports that become unused.

- [ ] **Step 3: Verify**

Run: `npm run typecheck && npm run lint`
Expected: PASS. (No server-action test harness exists in this repo; the pure overlap/claim rules are covered by Task 1 tests; manually move dates of a project with overlapping bulk/unit/serialized lines when the user tests the UI.)

- [ ] **Step 4: Commit**

```bash
git add app/pm/actions.ts
git commit -m "feat: validate bulk and unit availability on project date moves"
```

---

### Task 6: Availability page includes serialized models and shared claims

**Files:**
- Modify: `lib/queries/availability.ts`
- Modify: `components/availability-view.tsx`

**Interfaces:**
- Consumes: `loadClaimsForWindow`, `holdWindow`? (page window is explicit), `AvailabilityClaim`, `claimedQuantity`, `mergeClaims`, `freeStock`; `HoldWindow` `{ start: `${from}T00:00`, end: `${to}T23:59` }`.
- Produces: `AvailabilityRow.kind` becomes `"units" | "bulk" | "serialized"`; `AvailabilityClaim` imported from `@/lib/availability` (delete duplicate local type); serialized rows have `id` = model id, label = model name, make, total/unavailable/outNow/claims/free like numbered rows.

- [ ] **Step 1: Refactor `getAvailability` to use the shared loader**

- Keep existing `models`, `bulk` (`assets kind=bulk`), and `numbered_units` fetches.
- Add a parallel fetch of top-level serialized assets: `assets` where `kind = "serialized"`, `parent_kit_id is null`, selecting `id, model_id, status, models(name, make)`, ordered by `id`, via `fetchAllRows`.
- Build model filtering as today with `matches([make, name])`. Build bulk hits filtered by search. Build serialized models from top-level serialized assets with non-null `model_id`, filtered by `models` row make/name search; include only models that exist in the loaded `models` list or use the asset's embedded model name/make.
- Build scope: `assetIds = [...bulkIds, ...serializedAssetIds]`, `modelIds = numbered model IDs with totals > 0`. Call `const claims = await loadClaimsForWindow({ start: \`${from}T00:00\`, end: \`${to}T23:59\` }, { assetIds, modelIds })` once (no exclude).
- For numbered/bulk rows map `claims.byModel.get(model.id) ?? []` / `claims.byAsset.get(bulk.id) ?? []`; replace the old `claimsBy` block and `modelClaims`/`bulkClaims` queries.
- For each serialized model: `total = count of serialized assets for model`; `unavailable = count status in in_repair/missing/retired`; `outNow = count status === "checked_out"`; `claims = mergeClaims(...assets of model map(a => claims.byAsset.get(a.id) ?? []))`; `free = freeStock(total, unavailable, claimedQuantity(claims), outNow, includesToday)`. Append rows with `kind: "serialized"`, label model name, make model make; keep existing `if (total===0)` skips for units and bulk.

- [ ] **Step 2: Update `components/availability-view.tsx`**

- Badge text: `"units"` → `"numbered units"`, `"serialized"` → `"serialized units"`, else `"bulk stock"`.
- Show `row.outNow > 0` note for both `"units"` and `"serialized"` rows.
- Keep the claim list rendering unchanged (it uses `claim.jobId`, `claim.loadIn`, `claim.loadOut`, `claim.quantity`) — the imported `AvailabilityClaim` has the same fields.
- Footer copy stays accurate for all three kinds.

- [ ] **Step 3: Run the full gate**

Run: `npm run typecheck && npm run lint && npm test && npm run build`
Expected: PASS; build succeeds with all routes.

- [ ] **Step 4: Commit**

```bash
git add lib/queries/availability.ts components/availability-view.tsx
git commit -m "feat: include serialized models in availability"
```

---

### Task 7: Clickable claim job ids with project hover details

**Files:**
- Modify: `lib/availability.ts` (`AvailabilityClaim`, `ClaimProjectRow`, `summarizeClaims`)
- Modify: `lib/availability.test.ts`
- Modify: `lib/queries/project-availability.ts` (select `projects(id, job_id, event_name, ...)`)
- Modify: `app/pm/projects/[id]/gear.tsx`
- Modify: `components/gear-add-table.tsx`
- Modify: `app/pm/projects/[id]/page.tsx` and `app/projects/[id]/page.tsx` (pass `job_id`/`event_name` to GearSection)

**Interfaces:**
- Consumes: `areaHref`/`Area` from `@/lib/area`, `formatWhen` from `@/lib/when`, `Link` from `next/link`.
- Produces:
  - `AvailabilityClaim` gains `projectId: string` and `eventName: string | null`; `ClaimProjectRow` gains `id: string` and `event_name: string | null`.
  - `GearAddTable` props add `area: Area` and the project's `{ jobId, eventName, loadIn, loadOut }` for the own-project link.
  - `GearAddRow.clash` becomes `AvailabilityClaim | null` (instead of `string | null`); `claims` remains `AvailabilityClaim[]`; `already` links use the same helper.

- [ ] **Step 1: Add project id/name to claims and use resolved window dates**

In `lib/availability.ts`:
- `ClaimProjectRow` adds `id: string` and `event_name: string | null`.
- `AvailabilityClaim` adds `projectId: string` and `eventName: string | null`.
- In `summarizeClaims`, store `projectId: project.id`, `jobId: project.job_id`, `eventName: project.event_name`, and set `loadIn`/`loadOut` to the resolved `holdWindow(project).start/.end` (so event-only jobs show their event dates).
- Update `mergeClaims` to preserve these fields (spread existing).
- Update tests in `lib/availability.test.ts` fixtures to supply `id`/`event_name`, assert the new fields, and assert event-only fallback puts event dates in `loadIn`/`loadOut`.

In `lib/queries/project-availability.ts`, both `project_items` selects include `projects(id, job_id, event_name, status, load_in_date, load_out_date, event_start_date, event_end_date)`.

- [ ] **Step 2: Render job-id links and tooltips in `components/gear-add-table.tsx`**

- Add props: `area: Area`, `project: { jobId: string; eventName: string | null; loadIn: string | null; loadOut: string | null }`.
- Helper `projectTitle({ eventName, jobId, loadIn, loadOut })`: join `eventName ?? "Untitled project"`, `jobId`, and `[formatWhen(loadIn), formatWhen(loadOut)].filter(Boolean).join(" → ")` with `" · "`.
- Helper `projectHref(projectId) = areaHref(\`/pm/projects/${projectId}\`, area)`.
- In the Free cell, `already` becomes `{row.already} on ` followed by a `Link` to the current project's href with text `project.jobId` and `title={projectTitle(project)}`; same small muted text classes, link class `underline decoration-dotted underline-offset-2 hover:text-brand`.
- For `row.claims`, render each as `{quantity} on ` + `Link` to `projectHref(claim.projectId)` with text `claim.jobId` and `title={projectTitle(claim)}`, comma-separated. Remove the `claimBreakdown` import from this component if no longer used.
- For `row.clash`, render `On ` + the same `Link` with `claim.jobId` / `projectTitle(row.clash)` instead of a plain job string. Keep the clash badge classes; link inside badge uses `text-negative underline decoration-dotted underline-offset-2`.

- [ ] **Step 3: Wire props from the project pages and gear section**

- `app/pm/projects/[id]/page.tsx` and `app/projects/[id]/page.tsx`: pass `job_id: project.job_id` and `event_name: project.event_name` in the GearSection `project` prop.
- `app/pm/projects/[id]/gear.tsx`: extend the project prop type with those fields; when building `GearAddRow`:
  - Single-asset clash becomes the first `AvailabilityClaim` across the kit family (or asset itself) rather than just its `jobId`; keep `clash: null` for bulk.
  - `GearAddTable` receives `area` (from `areaBase()`) and `project={{ jobId: project.job_id, eventName: project.event_name, loadIn: project.load_in_date, loadOut: project.load_out_date }}`.
- Keep `claimBreakdown` for server action error strings; nothing changes in `app/pm/actions.ts`.

- [ ] **Step 4: Verify**

Run: `npx vitest run lib/availability.test.ts && npm run typecheck && npm run lint`
Expected: PASS; all pages typecheck with the new props.

- [ ] **Step 5: Commit**

```bash
git add lib/availability.ts lib/availability.test.ts lib/queries/project-availability.ts "app/pm/projects/[id]/gear.tsx" components/gear-add-table.tsx "app/pm/projects/[id]/page.tsx" "app/projects/[id]/page.tsx"
git commit -m "feat: link gear claims to their projects with hover details"
```

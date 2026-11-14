# Inventory Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A runnable Next.js + Supabase app where INV logs in and manages equipment (serialized, bulk, kits), catalog, locations, and maintenance.

**Architecture:** Next.js App Router (TypeScript, Tailwind) on top of Supabase (Postgres, Auth, Storage, RLS). The full schema is created up front via SQL migrations; the app is built INV-first. Server Components read via Supabase server client; mutations go through server actions. Role-gated routes keep TECH/PM out of INV screens.

**Tech Stack:** Next.js 15 (App Router), TypeScript, Tailwind CSS v4, @supabase/supabase-js, @supabase/ssr, vitest (pure-logic tests), Supabase hosted (Postgres + RLS + Storage).

**Spec:** `docs/superpowers/specs/2026-11-14-inventory-design.md`

## Global Constraints

- Node v26, npm 11 (available). No Docker, no supabase CLI — use hosted Supabase; migrations are plain SQL.
- Target Supabase hosted project; env vars in `.env.local`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (seed only).
- Every must-have field from the spec is a real typed column; ad-hoc fields go in `custom_fields jsonb`.
- `asset_tag` format `{CATEGORY_CODE}-{NNNNN}`; globally unique.
- Schema changes are versioned SQL files in `supabase/migrations/`, numbered `0001_…` up.
- DB types are hand-written in `lib/types.ts` (regenerate later with `supabase gen types` when CLI is available).
- All money as `numeric(12,2)`; all dates as `date` (no timestamps for business dates).

## Review Focus

1. **Duplicate asset tag / serial** — a second asset with the same `asset_tag` must fail with a friendly "tag already exists" error, not a raw constraint crash.
2. **Kit cycles** — a kit must never become its own ancestor (`parent_kit_id` pointing up its own tree).
3. **Negative bulk stock** — bulk `quantity` must never go below 0 on adjustment.
4. **Deleting a referenced row** — deleting a category/model/location that assets still use must be rejected, not silently orphan data.
5. **Monthly maintenance across month ends** — "monthly" from Jan 31 must land on Feb 28/29, never Mar 3.
6. **Deleting an asset with images** — removing an asset must also remove its Storage objects and `asset_images` rows.

---

### Task 0: Scaffold + Git init

**Files:**
- Create: `.gitignore`, `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `app/layout.tsx`, `app/globals.css`, `app/page.tsx`, `.env.local.example`

**Interfaces:**
- Produces: a buildable Next.js 15 app with Tailwind; `npm run dev`, `npm run build`, `npm run typecheck` all work.

- [ ] **Step 1:** `git init` and create `npx create-next-app@latest . --ts --tailwind --eslint --app --src-dir=false --import-alias "@/*"` (accept defaults for the rest).
- [ ] **Step 2:** `npm i @supabase/supabase-js @supabase/ssr` and `npm i -D vitest`.
- [ ] **Step 3:** Add scripts: `"typecheck": "tsc --noEmit"`, `"test": "vitest run"`.
- [ ] **Step 4:** Verify: `npm run build` succeeds, `npm run dev` serves the default page.
- [ ] **Step 5:** Commit `chore: scaffold Next.js app`.

---

### Task 1: Database schema (enums, tables, RLS, triggers)

**Files:**
- Create: `supabase/migrations/0001_schema.sql`, `supabase/seed.sql`

**Interfaces:**
- Produces: full spec schema in Postgres with enums, `updated_at` trigger, `audit_logs` trigger, and RLS policies so only INV mutates inventory and everyone can read their own profile.

- [ ] **Step 1:** Write `0001_schema.sql` — create all 8 enums and all 13 tables from the spec, with FK `ON DELETE RESTRICT` on `model_id`, `category_id`, `location_id`, `parent_kit_id`, `project_type_id`, `asset_id`; `ON DELETE CASCADE` only on `asset_images.asset_id` and `audit_logs` (log lives independently).
- [ ] **Step 2:** Add `UNIQUE` on `assets.asset_tag`, `projects.job_id`; `CHECK (quantity >= 0)` and `CHECK (min_stock >= 0)` on `assets`; `CHECK (interval > 0)` on `maintenance_schedules`.
- [ ] **Step 3:** Add `set_updated_at()` trigger on all mutable tables; `audit_log()` trigger that writes `before`/`after` JSON on `assets`, `models`, `categories`, `locations`, `maintenance_schedules`, `maintenance_records`.
- [ ] **Step 4:** Enable RLS on all tables; write policies: `profiles` (self read/write), inventory tables (INV full access via `profiles.role`), `projects`/`project_items`/`checkouts` (INV read; PM/TECH policies added in the PM plan).
- [ ] **Step 5:** Write `supabase/seed.sql` — sample categories/models/assets/locations and one INV user profile placeholder.
- [ ] **Step 6:** Verify by applying the SQL in a scratch Supabase SQL editor (or note as prerequisite); ensure no syntax errors.
- [ ] **Step 7:** Commit `feat: full database schema with RLS and triggers`.

---

### Task 2: Supabase client helpers + DB types

**Files:**
- Create: `lib/supabase/client.ts`, `lib/supabase/server.ts`, `lib/types.ts`

**Interfaces:**
- Produces: `createClient()` (browser, anon), `createServerClient()` (server, session-aware), and `Tables`/`Enums` type names matching the schema exactly (task 3+ import these).

- [ ] **Step 1:** Write `lib/supabase/client.ts` exporting a singleton browser client.
- [ ] **Step 2:** Write `lib/supabase/server.ts` exporting `createServerClient()` (cookie-based, per @supabase/ssr App Router pattern).
- [ ] **Step 3:** Hand-write `lib/types.ts` with `Database`, `Enums` (`role`, `asset_kind`, `ownership`, `asset_status`, `condition`, `maint_type`, `frequency`), and row types for each table, matching `0001_schema.sql`.
- [ ] **Step 4:** Verify `npm run typecheck` passes.
- [ ] **Step 5:** Commit `feat: supabase clients and DB types`.

---

### Task 3: Auth — login, role, route guard

**Files:**
- Create: `middleware.ts`, `app/(auth)/login/page.tsx`, `app/(auth)/actions.ts`, `lib/auth.ts`
- Modify: `app/layout.tsx` (add user context if needed)

**Interfaces:**
- Consumes: `createServerClient()` (Task 2), `profiles.role`.
- Produces: `getUser()`, `getRole(): Enums['role'] | null`; login form that signs in and redirects by role (`INV` → `/inv/dashboard`); `middleware.ts` that redirects unauthenticated users to `/login` and non-INV from `/inv/*` to a "no access" page.

- [ ] **Step 1:** Write `lib/auth.ts` — `getUser()` and `getRole()` using the server client.
- [ ] **Step 2:** Write `app/(auth)/login/page.tsx` + `actions.ts` — email/password sign-in; on success fetch `profiles.role` and redirect.
- [ ] **Step 3:** Write `middleware.ts` — session refresh + route guard by role.
- [ ] **Step 4:** Verify: `npm run build`; manually, a signed-out request to `/inv/dashboard` redirects to `/login`.
- [ ] **Step 5:** Commit `feat: auth login and role-based route guard`.

---

### Task 4: INV dashboard

**Files:**
- Create: `app/(inv)/layout.tsx`, `app/(inv)/dashboard/page.tsx`, `lib/queries/dashboard.ts`

**Interfaces:**
- Consumes: `getRole()`, server client.
- Produces: `getDashboardStats()` returning `{ totalAssets, serializedCount, bulkCount, kitCount, lowStockCount, dueMaintenanceCount }`.

- [ ] **Step 1:** Write `lib/queries/dashboard.ts` — counts + `low stock` (`kind='bulk' AND quantity <= min_stock`) + `due maintenance` (`next_due_date <= now()`).
- [ ] **Step 2:** Write the dashboard page rendering stat cards and a low-stock + due-maintenance list.
- [ ] **Step 3:** Verify: `npm run typecheck` and `npm run build`.
- [ ] **Step 4:** Commit `feat: INV dashboard`.

---

### Task 5: Equipment CRUD (serialized, bulk, kit)

**Files:**
- Create: `app/(inv)/assets/page.tsx`, `app/(inv)/assets/[id]/page.tsx`, `app/(inv)/assets/actions.ts`, `lib/assets.ts`, `lib/assets.test.ts`

**Interfaces:**
- Consumes: `asset_kind` enum, `models` list, `locations` list.
- Produces: `generateAssetTag(categoryCode: string, n: number): string` (format `{CODE}-{NNNNN}`), `createAsset`, `updateAsset`, `deleteAsset` server actions; list + detail pages.

- [ ] **Step 1:** Write failing test for `generateAssetTag` (pads to 5, uppercases code) and for next-tag sequencing.
- [ ] **Step 2:** Implement `generateAssetTag` in `lib/assets.ts`; run `npm test` to green.
- [ ] **Step 3:** Write `actions.ts` — create (kind-aware: serialized/kit get generated tag + require serial; bulk requires quantity), update, delete. Catch unique-violation on `asset_tag` and return a friendly message.
- [ ] **Step 4:** Write list page (filter by kind, search by tag/name/serial) and detail page (all fields, `custom_fields` editor).
- [ ] **Step 5:** Verify: `npm run typecheck`; manual create/edit/delete of one of each kind.
- [ ] **Step 6:** Commit `feat: equipment CRUD`.

---

### Task 6: Asset images (Storage)

**Files:**
- Create: `app/(inv)/assets/[id]/images.tsx`, `lib/images.ts`

**Interfaces:**
- Consumes: `asset_images` table, Supabase Storage bucket `asset-images`.
- Produces: `uploadAssetImage(assetId, file)` and `deleteAssetImage(imageId)` server actions; image gallery component on the asset detail page with a primary cover.

- [ ] **Step 1:** Write `lib/images.ts` — upload to `asset-images/{assetId}/{uuid}`, insert `asset_images` row; delete removes Storage object then row.
- [ ] **Step 2:** Write `images.tsx` gallery (upload, set primary, delete).
- [ ] **Step 3:** Wire into asset detail page; deleting an asset deletes its images.
- [ ] **Step 4:** Verify: `npm run typecheck`; manual upload/delete/set-primary.
- [ ] **Step 5:** Commit `feat: asset images via Supabase Storage`.

---

### Task 7: Catalog (categories, subcategories, models)

**Files:**
- Create: `app/(inv)/catalog/page.tsx`, `app/(inv)/catalog/actions.ts`, `lib/catalog.ts`

**Interfaces:**
- Consumes: `categories` (self-ref), `models`.
- Produces: `createCategory`, `createModel` server actions; tree + model list UI with a model form (weight, dims, specs jsonb, image_url, manual_url, replacement_cost).

- [ ] **Step 1:** Write `lib/catalog.ts` + `actions.ts` (create/update/delete category and model; deleting a category/model in use is rejected by the DB constraint and surfaced as an error).
- [ ] **Step 2:** Write catalog page: category tree (nested), models under the selected category, model create/edit form.
- [ ] **Step 3:** Verify: `npm run typecheck`; manual category + model CRUD, nested subcategory.
- [ ] **Step 4:** Commit `feat: catalog with categories and models`.

---

### Task 8: Locations (nested)

**Files:**
- Create: `app/(inv)/locations/page.tsx`, `app/(inv)/locations/actions.ts`

**Interfaces:**
- Consumes: `locations` (self-ref).
- Produces: `createLocation`, `updateLocation`, `deleteLocation` server actions; nested tree UI (warehouse → rack → shelf).

- [ ] **Step 1:** Write `actions.ts` (create/update/delete; reject deleting a location that still holds assets).
- [ ] **Step 2:** Write locations page rendering the nested tree and an add/edit form.
- [ ] **Step 3:** Verify: `npm run typecheck`; manual nested create + delete rejection.
- [ ] **Step 4:** Commit `feat: nested locations`.

---

### Task 9: Kits — assemble and dismantle

**Files:**
- Create: `app/(inv)/kits/page.tsx`, `app/(inv)/kits/actions.ts`, `lib/kits.ts`, `lib/kits.test.ts`

**Interfaces:**
- Consumes: `assets.kind`, `assets.parent_kit_id`.
- Produces: `assembleKit(kitId, childAssetIds[])` and `dismantleKit(kitId)`; `assertNoCycle(kitId, childId)` guard.

- [ ] **Step 1:** Write failing test for `assertNoCycle` (reject adding a kit as its own descendant).
- [ ] **Step 2:** Implement `assertNoCycle` in `lib/kits.ts`; `npm test` green.
- [ ] **Step 3:** Write `assembleKit` (sets `parent_kit_id`, only `serialized` children allowed) and `dismantleKit` (clears children's `parent_kit_id`, marks kit `retired`).
- [ ] **Step 4:** Write kits page: pick a kit, add/remove serialized children, show contents; dismantle button.
- [ ] **Step 5:** Verify: `npm run typecheck`; manual assemble + dismantle; a nested kit inside a kit.
- [ ] **Step 6:** Commit `feat: kit assemble and dismantle`.

---

### Task 10: Maintenance (schedules + records + due computation)

**Files:**
- Create: `app/(inv)/maintenance/page.tsx`, `app/(inv)/maintenance/actions.ts`, `lib/maintenance.ts`, `lib/maintenance.test.ts`

**Interfaces:**
- Consumes: `maintenance_schedules`, `maintenance_records`, `frequency` enum.
- Produces: `nextDueDate(date, frequency, interval): Date` (handles month-end), `createSchedule`, `logRecord` (advances schedule dates), `createAdHocRecord`; maintenance page with "overdue/upcoming" list.

- [ ] **Step 1:** Write failing test for `nextDueDate` — monthly from Jan 31 → Feb 28 (and leap-year Feb 29); weekly, quarterly, yearly cases.
- [ ] **Step 2:** Implement `nextDueDate`; `npm test` green.
- [ ] **Step 3:** Write `actions.ts` — create schedule (seeded `safety_test` type), log record against schedule (advance `last_done_date`/`next_due_date`), ad-hoc record.
- [ ] **Step 4:** Write maintenance page: overdue list, schedule list, record form.
- [ ] **Step 5:** Verify: `npm run typecheck`; manual schedule + record, month-end advance.
- [ ] **Step 6:** Commit `feat: recurring and ad-hoc maintenance`.

---

### Task 11: Audit log viewer + wiring

**Files:**
- Create: `app/(inv)/audit/page.tsx`, `lib/queries/audit.ts`

**Interfaces:**
- Consumes: `audit_logs` (written by DB trigger from Task 1).
- Produces: `getAuditLog(limit, entity?)`; a page listing recent changes (actor, action, entity, when) filtered by entity.

- [ ] **Step 1:** Write `lib/queries/audit.ts` and the audit page (list with entity filter).
- [ ] **Step 2:** Verify: `npm run typecheck`; manually, editing an asset produces an `audit_logs` row visible on the page.
- [ ] **Step 3:** Commit `feat: audit log viewer`.

---

### Task 12: Seed data + setup guide

**Files:**
- Create: `README.md`, `supabase/seed.sql` (finalize)

**Interfaces:**
- Produces: a README documenting Supabase project setup, applying migrations + seed, env vars, and running the app.

- [ ] **Step 1:** Write `README.md` — create Supabase project, run `0001_schema.sql` + `seed.sql` in the SQL editor, set `.env.local`, `npm i && npm run dev`.
- [ ] **Step 2:** Finalize `seed.sql` with representative AV data (categories, models, a serialized asset, a bulk item, a kit, nested locations, a maintenance schedule).
- [ ] **Step 3:** Verify: `npm run build` from clean.
- [ ] **Step 4:** Commit `docs: setup guide and seed data`.

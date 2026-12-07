# PM-INV role with its own /pm-inv pages

Date: 2026-12-07
Status: proposed

## Why

One person runs both projects and inventory. Today that means a PM role and an
INV role, two areas, and a mental switch. They want one role whose home is
`/pm-inv` and whose whole area lives under `/pm-inv`.

## Decisions already made

- Role label: `PM-INV` (Postgres enum `'PM-INV'`, TypeScript `"PM-INV"`).
- Home and redirect target: `/pm-inv`.
- Own `/pm-inv` route tree. Pages do not bounce back to `/inv` or `/pm`.
- Merged dashboard, not two stacked dashboards.
- Nav groups:
  - Overview: Dashboard, Calendar, Availability
  - Projects: Projects, Clients, Suppliers, Utils
  - Inventory: Assets, Kits, Numbered units, Cases, Catalog, Locations,
    Maintenance, Sub-rent
  - History: Log
- PM-INV inherits INV's scan, checkout, count and mark-missing rights.
- Loading: the role shell stays; only the content area shows the skeleton.

## Access model

- `0040_pm_inv_role.sql`: add the enum value. Separate file because Postgres
  will not use a new enum value in the same transaction that adds it.
- `0041_pm_inv_access.sql`: redefine `is_inv()` and `is_pm()` to include
  `PM-INV`. Every existing policy and SECURITY DEFINER function follows from
  those two helpers, so no per-table policy is rewritten.
- PM-INV is not assignable as TECH crew: `assignTech` already requires
  `role = 'TECH'`.
- Login, `/` and not-found send PM-INV to `/pm-inv`.

## Route tree

```
/pm-inv                          merged dashboard
/pm-inv/calendar
/pm-inv/availability
/pm-inv/projects                 projects list
/pm-inv/projects/new
/pm-inv/projects/[id]            project manage page
/pm-inv/clients
/pm-inv/suppliers
/pm-inv/utils
/pm-inv/assets                   full inventory assets list
/pm-inv/assets/new
/pm-inv/assets/[id]
/pm-inv/assets/[id]/label        print (same (print) layout)
/pm-inv/assets/export            CSV
/pm-inv/maintenance
/pm-inv/kits
/pm-inv/kits/[id]
/pm-inv/devices
/pm-inv/devices/new
/pm-inv/devices/[id]
/pm-inv/devices/[id]/label
/pm-inv/devices/export
/pm-inv/cases
/pm-inv/cases/[id]
/pm-inv/subrent                  INV version (add/edit/delete)
/pm-inv/catalog
/pm-inv/locations
/pm-inv/audit
/pm-inv/profile
```

The PM-INV supplier/sub-rent/assets pages are the INV versions (full
management), not the read-only PM copies.

## One implementation, own pages

Each `/pm-inv` route is a real page file. It renders the same page body the
INV/PM route renders; the body is not duplicated.

- The proxy sets an `area` request cookie from the URL:
  `pm-inv`, `pm`, `inv` or `tech`.
- Server pages and actions read it through `lib/area.ts`:
  - `areaBase()` returns the area.
  - `areaHref(canonicalPath, area)` rewrites `/inv/*` and `/pm/*` to
    `/pm-inv/*` when the area is `pm-inv`; `/tech` stays `/tech`;
    `/pm` maps to `/pm-inv/projects`, `/pm/new` to
    `/pm-inv/projects/new`, `/projects/*` to `/pm-inv/projects/*`.
  - `areaPath(path)` is the async convenience for actions.
  - `/label` and `/export` are never rewritten to an app page; the PM-INV
    print/export routes are dedicated files.
- Server actions redirect through `areaPath`, so a save started in `/pm-inv`
  returns to `/pm-inv`.
- Links inside server pages use `areaHref`; client filters
  (`GearFilters`, `AssetFilterBar`, `ShellSearch`) derive the area from
  `usePathname`.
- Existing `/inv` and `/pm` URLs keep working unchanged: their area is
  `inv`/`pm`, so `areaHref` is a no-op.

Rejected alternatives:

- Re-export pages + proxy redirect every `/inv`/`/pm` link: the user asked
  for its own pages, and the extra redirect hurts client filters.
- Copy every page under `/pm-inv`: about 3,000 duplicated lines and two
  copies to keep in sync.
- Combined nav bolted onto the existing INV/PM areas (the previous attempt,
  now reverted): not its own area.

## Shell, nav, dashboard

- `app/pm-inv/layout.tsx`: same shell as INV/PM (sidebar, mobile header,
  profile, sign out, receipt banner, scroll preserve) with the combined nav,
  and shell search pointing at `/pm-inv/assets`.
- `app/pm-inv/nav.tsx`: the four groups above, active state for nested paths
  (`/pm-inv/projects/*`, `/pm-inv/assets/*`, …).
- `app/pm-inv/page.tsx`: merged dashboard.
  - Top row combines inventory counts (total, serialized, bulk, kits, low
    stock, due maintenance) and project counts (active, loading in 7 days,
    live now, gear out).
  - Below: Low stock, Due maintenance, Upcoming projects, Needs attention.
  - Primary actions: New project, New asset.
- `/pm-inv/profile` renders the existing profile view.

## Loading

- `components/content-skeleton.tsx`: the existing header/card pulse.
- `app/pm-inv/loading.tsx`, `app/inv/loading.tsx`, `app/pm/loading.tsx`,
  `app/tech/loading.tsx`, `app/projects/loading.tsx`.
- Root `app/loading.tsx` imports the same skeleton.
- Nested loading files sit inside the role layouts, so the sidebar and header
  stay while the content loads. This fixes the whole-page skeleton on refresh.

## Files expected to change

- `lib/types.ts`, `lib/area.ts` (+ test), `proxy.ts`
- `app/(auth)/actions.ts`, `app/page.tsx`, `app/not-found.tsx`
- `app/inv/layout.tsx`, `app/pm/layout.tsx`, `app/tech/layout.tsx`,
  `app/projects/layout.tsx` (role gates)
- `app/pm-inv/layout.tsx`, `nav.tsx`, `page.tsx`, `loading.tsx`, `profile`
- `app/pm-inv/**/page.tsx` route files
- `app/(print)/pm-inv/**/label` and `app/pm-inv/**/export` routes
- `app/pm/actions.ts` and `app/inv/**/actions.ts` redirects/revalidations
- links in the shared pages/components listed by the route tree
- `supabase/migrations/0040_pm_inv_role.sql`,
  `supabase/migrations/0041_pm_inv_access.sql`

## Risks

- One missed hardcoded `/inv` or `/pm` link leaves the PM-INV area. A grep for
  those literals plus the `areaHref` test covers the common cases; there is no
  browser walkthrough here.
- Server actions must see the `area` request cookie; the proxy matcher covers page POSTs.
- If the migrations are not applied, PM-INV cannot be assigned and the app
  falls back to no access.
- The working tree currently holds an uncommitted revert of the previous
  PRO_INV/PM_INV attempt. The implementation must commit that revert together
  with the first slice (excluding `todo.md`) or the tree will mix both role
  models.

## Verification

- `npx tsc --noEmit`, `npx eslint .`, `npx vitest run`.
- New tests: `areaHref` mapping, role home redirects.
- User applies `0040` then `0041`, sets one profile to `PM-INV`, and logs in.

# LangPros ERP Mobile App & Scanning Blueprint

> **Status 2026-12-29:** The mobile companion is live for all roles with a 5-tab
> shell (Home, Projects, Scan/Lookup, Assets, Profile), calendar, assets/kits/
> units/cases, scanning, and project PDF/XLS export. Online-only remains an
> explicit decision. Still deferred: shared scan RPCs/scan log, mobile project/
> inventory write flows, mobile availability, EAS/store release and web scanner
> polish. ADMIN exists in Supabase/web now; admin feature switches are currently
> web-only.

> Scope: **all app roles** — TECH, INV, PM, PM-INV and the planned ADMIN role —
> plus QR/barcode scanning on web/PC and mobile.

## 1. What already exists

- **Stickers:** asset, numbered-unit and flight-case label pages print **QR** or
  **Code 128 barcode** from `lib/labels.ts`.
  - Asset label = `assets.asset_tag`
  - Unit label = `numbered_units.code`
  - Case label = `unit_cases.code`
- **Web tech scan console:** `/tech/projects/[id]` has a scan bar backed by
  `techScanAsset`.
  - Open checkout on this project → checks the asset **in**
  - Otherwise, if on the project gear list → checks it **out**
  - Assigned crew only; completed/cancelled projects blocked
- **Existing backend RPCs:** `checkout_asset`, `checkin_asset`,
  `checkout_case`, `checkin_case`, `confirm_count_out`, `confirm_count_in`,
  `hard_delete_numbered_units`.
- **Existing roles:** TECH, INV, PM, PM-INV are implemented with role shells.
  **ADMIN is planned but not implemented yet** (no role enum, route or gates).
- **Existing web areas:** each role has dashboards, projects/gear planning,
  assets/kits/units/cases, maintenance, calendar, availability, audit.

## 2. PC scanning with a plug-in scanner

A USB or Bluetooth scanner works in **HID keyboard mode** — no driver or app
integration needed:

1. Use a **2D imager** if scanning both QR and Code 128; a 1D laser scanner only
   reads Code 128.
2. Configure scanner suffix to **Enter / CR**.
3. Focus the scan field in the browser.
4. Scan; the scanner types the tag + Enter and submits.

Current gaps on the web console:

- Scan input is not auto-focused/refocused after reloads.
- The tech scan bar handles asset tags; cases use a separate case search.
- No beep or large green/red result feedback.
- Scanning is wired into tech project movement, not global lookup/edit flows.

### Phase 0 — Web scanner polish

- Auto-focus and re-focus the scan field after each result.
- Support **asset tag + flight-case code + unit code** in one scanner input.
- Add short beep + large pastel result banner.
- Global scan lookup from the header/search: open the asset, unit, case or kit.
- On a project page, keep the existing one-motion rule: open checkout on this
  project checks in; planned item checks out; everything else gives a clear
  reason.
- Optional `/tech/scan` or `/scan` kiosk page for continuous scanning.

Existing sticker content stays unchanged — no reprint required.

## 3. Shared scanning backend

Add one shared Postgres API rather than duplicating rules in web and mobile.

### `scan_project_code(p_project uuid, p_code text, p_client_scan_id uuid default null)`

- Require authenticated role allowed to move project gear (assigned TECH, PM,
  PM-INV; ADMIN when added) and reject frozen projects.
- Normalize code: trim, support raw codes and future URL/prefix payloads.
- Resolve asset tag → case code → unit code.
- Apply the same one-motion rule and existing `checkout_*` / `checkin_*` RPCs.
- Return structured JSON:

```json
{
  "action": "checked_out",
  "kind": "asset",
  "code": "REC-01021",
  "label": "REC-01021 · Wireless Receiver",
  "message": "Checked out REC-01021"
}
```

- `p_client_scan_id` makes offline retries idempotent.
- Record each scan in a scan log for recent history and conflict diagnosis.

### `resolve_scan_code(p_code text)`

- Read-only lookup for INV/PM/PM-INV/ADMIN: returns matching asset, kit item,
  numbered unit or flight case with permission-safe summary.
- Mobile uses it for global "scan to open" without granting edit rights.
- Unit-code scanning on project counts stays an explicit follow-up until the
  count RPCs accept a unit code.

### Mobile backend access model

- **No Next.js Server Actions from mobile.** Use Supabase Auth + RLS for plain
  reads/writes and Postgres RPCs for business rules.
- Straight CRUD that already has RLS policies can be called directly from the
  app (assets metadata, kits, suppliers, locations, etc.), matching web rules.
- Complex mutations that live in Next server actions today (project gear add,
  purchase save, imports, guarded deletes) need shared RPCs before mobile can
  offer them. Do not reimplement availability/clash/guards in the app.
- ADMIN access waits on the planned `ADMIN` role + RLS/admin migration; the
  mobile role map should include ADMIN from the start.

## 4. Mobile app blueprint — all roles

### Stack

- **Expo + React Native + TypeScript + Expo Router**
- **Supabase JS** directly (same accounts, RLS and RPCs)
- **expo-camera** (`CameraView`) for QR + Code 128 scanning
- **expo-secure-store** for sessions
- **expo-haptics** + audio for scan feedback
- **expo-image-picker / expo-document-picker** for asset photos/documents
- **expo-sqlite** for offline cache/queue
- **expo-notifications** later for assignment, maintenance and availability alerts
- Same Gemini design tokens: warm off-white, sky primary pills, pastel statuses.

Keep mobile as a separate `mobile/` Expo project. Share pure TypeScript
contracts/helpers where practical; never import Next server code into RN.

### Role-aware shell

Sign-in loads the profile role, then builds navigation from the same role rules
as web (`is_inv`, `is_pm`, `is_pm_inv`, tech/admin). Hiding nav is UX only —
RLS and RPC checks remain the security boundary.

| Role | Mobile home | Main mobile capabilities |
| --- | --- | --- |
| **TECH** | Assigned projects / scan | Assigned projects, project scan console, counts confirm, read-only assets/kits/units/cases/maintenance, calendar, availability, profile |
| **INV** | Inventory dashboard | Assets CRUD/search/photo upload, kits, numbered units, flight cases, maintenance, purchases, suppliers, catalog, locations, sub-rented stock, audit, availability/calendar, global scan lookup, profile |
| **PM** | Projects dashboard | Projects list/detail/create/edit, project gear list add/remove, crew assignment, clients, venues, calendar, availability, read-only assets/purchases/suppliers, exports/share, global scan lookup, profile |
| **PM-INV** | Combined dashboard | Union of PM + INV capabilities in one role-aware shell |
| **ADMIN** (planned) | Admin dashboard | All areas plus user/role/access management once the admin role and permissions exist in web/Postgres |

Example bottom tabs:

- TECH: Projects · Scan · More
- INV: Home · Assets · Scan · More
- PM: Home · Projects · More
- PM-INV / ADMIN: Home · Projects · Inventory · More

Shared screens stay one implementation; role checks decide visible rows, action
buttons and navigation targets.

### Key screens

| Screen | Purpose |
| --- | --- |
| Sign in | Existing Supabase accounts |
| Role home | Dashboard counts/actions matching that role |
| Projects | Assigned/all/active projects depending on role; status, dates, client |
| Project detail | Details, crew, gear list with out/back state, scan CTA, PM planning actions |
| Scanner | Full-screen camera, QR/Code128, torch, manual code entry, continuous mode |
| Scan result | Large green/blue/red card, haptic/beep, reason on failure |
| Assets | Search/list, filters, open detail, INV edit/photo upload |
| Kits / Units / Cases | Role-appropriate browse; INV edit flows |
| Calendar / Availability | Month and period views with project/claim hover equivalents |
| Maintenance | Due list; INV logs record/schedule |
| More / Profile | Role switch not allowed in-app; logout, sync status, version |

### Global scan behavior by role

- **Project context:** scan runs project check-in/out with existing guards;
  TECH fields default to their assigned project; PM/PM-INV choose a project.
- **No project context:** scan resolves and opens the asset, unit, case or kit.
  Edit/add buttons appear only if that role has permission.
- **Unmatched/unauthorized code:** readable red result, never a silent failure.
- **Printed labels:** camera reads existing QR and Code 128 labels as-is.

### Offline plan

- **Tech field mode first:** cache assigned projects, gear lines and open
  checkouts; queue scans with `client_scan_id`; replay in order; show pending vs
  synced vs conflict.
- **INV:** cache unit/asset tag lookup for warehouse scans; allow online-only
  edits initially.
- **PM:** read-only project/calendar cache is optional later; planning and gear
  writes stay online until conflict handling is proven.
- Refresh caches after sync and make server state authoritative on conflict.

### Security and permissions

- Enforce role, assignment, project status, stock availability and overlap
  guards in Postgres RLS/RPCs — never trust the app shell.
- Mobile uses only the Supabase anon key; sessions in SecureStore.
- Follow web permissions by area:
  - Inventory management: INV, PM-INV, ADMIN
  - Project planning/gear/crew: PM, PM-INV, ADMIN
  - Own assigned project scanning + counts: TECH, plus PM/PM-INV/ADMIN as allowed
  - User/role/access management: ADMIN only (when implemented)
- Keep an audit trail for scan/movement and admin changes.

## 5. Delivery phases

### Phase 0 — Web scanning readiness (all roles)

- Auto-focus/refocus scanner input, Enter submit, beep + pastel result banner.
- Unified asset/case/unit scan lookup in web.
- Optional global scan jump; optional kiosk scan page.

### Phase 1 — Shared backend access layer

- `scan_project_code` RPC + scan log + permission/RLS tests.
- `resolve_scan_code` lookup.
- Shared RPCs for mobile write flows that currently exist only as Next server
  actions (project gear add/remove first; purchase save and guarded deletes next).

### Phase 2 — Expo MVP (all existing roles)

- Auth + role-aware navigation/home.
- Read dashboards/projects/assets/kits/units/cases for each role.
- Camera + manual scanner, project scan movement for TECH, global lookup for all.
- Online-only; internal EAS builds for TestFlight/Play internal testing.

### Phase 3 — Role workflows

- **PM/PM-INV:** project create/edit, gear list add/remove, crew, clients/venues.
- **INV/PM-INV:** asset edits + camera photo upload, kits, units, cases,
  maintenance, catalog/locations, purchases/suppliers.
- Shared scan lookup actions wired to permitted edit screens.

### Phase 4 — Field hardening

- Offline cache/queue for TECH scanning, sync status and conflict UI.
- Continuous scan mode, Bluetooth HID scanner input, push notifications.
- Calendar/availability mobile polish, exports/share.

### Phase 5 — Admin + store release

- Implement ADMIN role, routes, RLS and user/role/access management on web first,
  then unlock the ADMIN mobile area.
- Store assets, signing, production builds, rollout and crash/error monitoring.

## 6. Decisions to confirm before building

1. **Feature depth on mobile:** full INV/PM editing on phone, or field-first
   mobile for all roles (read + scan + selected quick edits) with deep editing
   still on web?
2. **Offline first release:** TECH scan queue only, or all-role offline reads?
3. **ADMIN timing:** wait until ADMIN exists on web/Postgres, or add ADMIN role
   support as part of this mobile project?
4. Do you want a dedicated global scan page in Phase 0, or scan inputs integrated
   into existing project/search screens first?

Recommended start: **Phase 0 + Phase 1**, then Phase 2 Expo MVP with role-aware
shell and scanning.

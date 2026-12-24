# LangPros ERP — Roles & Features

Last updated: 2026-12-24

## Status legend

- **Implemented** — available in the app now.
- **Partial** — the feature exists, but has a known missing part or deferred follow-up.
- **Not implemented** — planned/needed, but no UI or working flow yet.

## Roles at a glance

| Role | Area | Purpose | Status |
|---|---|---|---|
| **INV** — Inventory Manager | `/inv` | Owns the warehouse: assets, kits, numbered units, flight cases, stock, maintenance, purchases, suppliers, catalog, locations, sub-rented stock and audit history. | Implemented |
| **PM** — Project Manager | `/pm` | Plans events: projects, gear lists, crew, availability, clients, venues, project types, suppliers and sub-rented overflow. | Implemented |
| **PM-INV** — Project & Inventory | `/pm-inv` | Combined role: all PM planning tools plus all INV inventory tools in one area. | Implemented |
| **TECH** — Technician | `/tech` | Field/warehouse crew: sees projects and read-only gear info, scans assets/cases and confirms counts out/in. | Implemented, with some flight-case follow-ups |
| **ADMIN** — Administrator | `/admin` (planned) | Full access to every role/module plus user, role and access management. | **Not implemented yet** |

## Shared across all signed-in roles

| Feature | What it does / uses | Status |
|---|---|---|
| Login / logout | Supabase email/password authentication, session refresh, sign-out button in the shell. | Implemented |
| Password reset | Reset-password flow from the login screen. | Implemented |
| Role shell / sidebar / mobile nav | Each role gets its own sidebar, mobile nav, header search and sign-out. | Implemented |
| Profile page | Shows name, email, role and member-since date. Currently read-only — name/role are changed in the database. | Implemented |
| Profile editing / user management | Change own name, change roles, create/deactivate users, invite users. | Not implemented |
| Global asset search | Header search jumps to the role's asset list; scanners can type an exact asset tag to open the asset directly. | Implemented |
| Shared calendar | Month view of project load windows with status, client/event, hover card and links to project detail. | Implemented |
| Shared availability | Period overview of **only items assigned to active projects in the period**, with owner/unavailable stock, peak simultaneous claims, free/short badges, exact-match search, claim hover cards and project hover cards. | Implemented |
| Shared project detail | Read-only project overview opened from the calendar, with details, crew and gear overview. | Implemented |
| Toast / receipt feedback | Action confirmations and error feedback in the UI. | Implemented |
| Audit log coverage | Database triggers record create/edit/delete on inventory tables. | Implemented (viewed in Audit/Log page) |

---

## INV — Inventory Manager (`/inv`)

### Implemented features

| Feature | What it does / uses | Status |
|---|---|---|
| Dashboard | Counts total, serialized, bulk, kits, low stock and maintenance due; lists low-stock items and upcoming maintenance. | Implemented |
| Assets list | Search by name/tag/serial/model, filter by category, location, kind, status, low stock and exact-match; paginated. | Implemented |
| Asset add/edit/delete | Create and edit serialized, bulk and kit assets; soft-delete assets; attaches model, location, purchase, condition, ownership, values and notes. | Implemented |
| Asset CSV import / export | Upload CSV with row-level errors and downloadable error CSV; export inventory CSV and template. | Implemented |
| Asset detail | Shows full asset facts, photos, documents, purchase link, kit membership, maintenance schedules/records, project booking history and damage/write-off actions. | Implemented |
| Asset labels | QR/barcode label printing from asset detail. | Implemented |
| Asset photos and documents | Upload/delete asset images and documents in Supabase Storage. | Implemented |
| Archived assets | Archived list with permanent delete for already-archived assets. | Implemented |
| Restore archived records | Return an archived asset/unit/supplier/sub-rent back to active stock from the UI. | Not implemented (currently permanent delete only; database restore is manual) |
| Kits | Kit list and kit detail: create kits, add standalone items to a kit, remove items, dismantle a kit. | Implemented |
| Numbered units | Model summary and unit list with search; add numbered units by model/category and quantity; link to purchase invoice; status/location/case filters. | Implemented |
| Numbered unit detail | Edit unit serial, status, location, notes and case; retire/reinstate; print unit label. | Implemented |
| Numbered unit range delete / archive | Soft-delete a code range and browse archived units; permanent delete from Archived. | Implemented |
| Purchases | Purchase list and invoice detail showing assets/units bought on each invoice with supplier, date and cost. | Implemented |
| Suppliers | Supplier list with contacts; add/edit/archive suppliers; bulk archive; archived suppliers page with permanent delete. | Implemented |
| Flight cases | Create/edit cases, assign location, add units to a case by model + quantity or by typing a unit code, remove units from a case, QR and barcode labels. | Implemented |
| Flight case archive | Move a flight case to an archive list instead of deleting it. | Not implemented (delete currently releases units and permanently removes the case row) |
| Sub-rented inventory | Add/edit sub-rented items from the catalog with supplier, rate, quantity and notes; archive/bulk archive; archived page with permanent delete. | Implemented |
| Catalog | Manage categories/subcategories and models, including codes, rates, weights, dimensions and replacement cost; guarded category/model deletion. | Implemented |
| Locations | Nested location tree: add child locations, rename and delete locations with guardrails. | Implemented |
| Maintenance | Due/overdue and upcoming recurring schedules, recent one-off records; log maintenance and create recurring schedules. | Implemented |
| Calendar | Read-only month view of all project windows and crews; opens shared project overview. | Implemented |
| Availability | Period availability of assigned items with claim/project hover cards, exact search and free/short calculation. | Implemented |
| Audit / Log | View create/edit/delete history across inventory entities with entity filter and pagination. | Implemented |
| Profile | View own account and role details. | Implemented |

### Not implemented / pending for INV

| Item | Notes | Status |
|---|---|---|
| Admin-managed users and roles | No screen to create users, change roles or manage access; currently DB-driven. | Not implemented |
| Flight case archive/restore | See above. | Not implemented |
| Restore archived records in UI | Archived pages only support permanent delete. | Not implemented |

---

## PM — Project Manager (`/pm`)

### Implemented features

| Feature | What it does / uses | Status |
|---|---|---|
| Dashboard | Active jobs, loading in 7 days, live now, gear still out, next-two-weeks list, needs-a-hand list and past-event warning. | Implemented |
| Calendar | Month view of projects with status colours, PM/crew, project hover card and links to project detail. | Implemented |
| Availability | Period availability of items assigned to active projects, peak claims, free/short, exact-match search and hover cards. | Implemented |
| Projects list | Search by job/event/client; columns for job, client, event, PM, status, load-in and load-out (load dates at the end); pagination. | Implemented |
| New project | Create project with client, project type, venue, event dates, load-in/out, address and notes; job number auto-assigned. | Implemented |
| Project detail / planning | View and edit project details; change status; assign/remove technicians; see PM/crew; mark out gear missing; view returns/shortfalls; export PDF and Excel; delete with job-number confirmation (soft delete). | Implemented |
| Project gear list | Book and manage gear by project dates: individual assets, kits, serialized-by-model groups, bulk stock, numbered-unit model counts, flight cases and sub-rented overflow. | Implemented |
| Add gear availability | Three sections (Serialized, Bulk stock, Numbered units); availability shows free counts, current-project holds and other-project claims; project hover cards; clash warnings; exact quantity validation; reset quantity to 1 after add. | Implemented |
| Flight-case booking | Add a flight case as a project gear item; its numbered units are counted per model live from the case contents; removals and availability clashes respect case contents. | Implemented |
| Numbered-unit booking | Add numbered-unit models by quantity with availability capped by real free units and booked-case contents. | Implemented |
| Sub-rented overflow | Add sub-rented items from the sub-rented inventory to a project up to rented quantity; project gear list shows supplier/rate/remaining. | Implemented |
| Project exports | Download project PDF and Excel exported from project details and grouped gear lines. | Implemented |
| Clients | Add/edit/delete clients with contacts, email, website and notes; client list with row click detail/edit. | Implemented |
| Venues | Dedicated Venues tab: structured list with address/contact/requirements; add/edit/delete with address, map link, passes and PPE flags. | Implemented |
| Project types (Utils) | Manage project types (name, code, description) in Utils. | Implemented |
| Suppliers | Add/edit/archive suppliers (with contacts) from the PM area; archived suppliers remain INV-managed. | Implemented |
| Sub-rented inventory | Add/edit sub-rented items; PM can add/edit but cannot archive/delete (archive is INV-only). | Implemented |
| Assets | Read-only asset list and asset detail with search; no inventory edits. | Implemented |
| Purchases | Read-only purchase list and invoice detail; purchase assets/units are linked through purchases. | Implemented |
| Profile | View own account and role details. | Implemented |

### Partial / not implemented for PM

| Item | Notes | Status |
|---|---|---|
| Add gear in a modal | Current flow is inline three-section Add gear panel; modal version was listed as a possible UX change. | Not implemented (optional) |
| PM access to standalone flight-case/numbered-unit management | PM can book numbered units and flight cases on projects, but does not have INV's standalone units/cases management pages. | By design |
| Crew UI polish / custom crew card design | Crew list is simple name + remove; richer crew presentation was noted as a polish item. | Not implemented (optional polish) |
| User / role administration | No UI for user accounts or access changes. | Not implemented |

---

## PM-INV — Project & Inventory (`/pm-inv`)

PM-INV inherits **both** PM and INV access through the existing `is_pm()` / `is_inv()` helpers and route re-exports. It is the closest existing role to the planned Admin role, except it is still limited to PM/INV tools and has no user/role/access management.

### Implemented features

| Capability | What it does / uses | Status |
|---|---|---|
| All PM tools | Dashboard, calendar, availability, projects, project detail and gear lists, clients, venues, utilities, exports, suppliers and PM sub-rent workflows at `/pm-inv/*`. | Implemented |
| All INV tools | Dashboard, assets, kits, numbered units, purchases, flight cases, sub-rented inventory, catalog, locations, maintenance, archive pages, audit log and CSV import/export at `/pm-inv/*`. | Implemented |
| Inventory management | Create/edit/delete assets, kits, units, cases, suppliers, sub-rent, catalog and locations from the PM-INV area. | Implemented |
| Project management | Create/edit/delete projects, assign crew, manage gear lists, flight cases and numbered units. | Implemented |
| Calendar / availability | Shared calendar and availability with hover cards, exact search and period filtering. | Implemented |
| Profile | View account and role details. | Implemented |

### Not implemented for PM-INV

| Item | Notes | Status |
|---|---|---|
| Admin/user management | No user creation, role assignment or permission management UI. | Not implemented |
| Flight-case archive | Same gap as INV. | Not implemented |
| Restore archived records in UI | Same gap as INV. | Not implemented |

---

## TECH — Technician (`/tech`)

### Implemented features

| Feature | What it does / uses | Status |
|---|---|---|
| Dashboard | Counts my jobs, items/units/counts still out; lists live/upcoming assigned jobs and gear still in hand. | Implemented |
| Projects list | Active and past projects; shows assigned badge (`you're on it`) and links to scan console; all projects visible with assigned/read-only distinction. | Implemented |
| Project scan console | For assigned active projects: scan/type asset tag to check out or check back in, manual Check out / Check in on stickered items, and gear scan state badges. | Implemented |
| Flight-case scan | Search/scan a case code and check case out / check case in for the whole case, when the case's units overlap the project's planned numbered model counts. | Partial — PM-booked flight-case line integration still needed |
| Counts | Confirm count out / count in for bulk assets and numbered-unit model lines, with open/returned states and quantity validation. | Implemented |
| Project gear history | Recent movement list with asset, numbered-unit and count rows, conditions/notes and links to assets. | Implemented |
| Assets read-only | Search/list assets and open read-only asset detail (facts, photos, service history, purchase link). | Implemented |
| Kits read-only | Browse kits and contents count; open read-only kit/asset detail. | Implemented |
| Numbered units read-only | Search numbered units and view code, model, case and status. | Implemented |
| Flight cases read-only | Browse cases, their unit codes and count; open case detail modal. | Implemented |
| Calendar | Month view of project load windows and links. | Implemented |
| Availability | Period availability of assigned items with project/claim hover cards and exact search. | Implemented |
| Maintenance read-only | See overdue/due maintenance schedules and recent records; INV logs the work. | Implemented |
| Profile | View own account and role details. | Implemented |

### Not implemented / pending for TECH

| Item | Notes | Status |
|---|---|---|
| Scan PM-booked flight cases as planned units | `checkout_case` currently expects the project's numbered model counts in `project_items.model_id`; booking a case adds a `case_id` line instead, so a booked case scan needs the tech-side integration (show booked cases as planned unit totals and make the scan RPC aware of `project_items.case_id`). | Not implemented |
| Flight case/unit cancellation or correction from tech | Tech can only move gear through project scan/count flows; no undo/correction UI beyond checking back in / reporting quantities. | Not implemented |
| Mobile / React Native app | Product notes mention a future React Native client reusing the same backend and RLS. | Not implemented (planned future) |

---

## ADMIN — Administrator (planned, `/admin`)

**Status: not implemented yet.** The current role union is `INV | PM | PM-INV | TECH`; there is no `ADMIN` role, no `/admin` route, no admin gate, and no user/access administration UI. The existing database profiles and RLS still only recognize the four current roles.

### Planned features (all not implemented)

| Feature | Intended use | Status |
|---|---|---|
| `ADMIN` role and `/admin` route | Add admin role to types/enum/helpers (`is_admin()`), role labels/home route, proxy protection and layout gate. | Not implemented |
| Admin access to every area | Admin can open/use `/inv`, `/pm`, `/pm-inv`, `/tech` and all their features without being blocked by role gates, or via an admin switcher. | Not implemented |
| Admin dashboard | Overview of users, role assignments, active sessions/recent activity, inventory/project totals and access-change history. | Not implemented |
| User list and user detail | Browse all auth users/profiles, view email, full name, role, status, created/last-seen information. | Not implemented |
| Create / invite users | Create or invite user accounts, set initial name/role, trigger password reset/invite flow. | Not implemented |
| Edit / deactivate users | Change full name, activate/deactivate accounts, reset password, remove access without deleting audit history. | Not implemented |
| Role assignment | Assign any existing role (INV, PM, PM-INV, TECH, ADMIN) to a user and transfer between roles safely. | Not implemented |
| Granular access / permissions | Let admin grant a user access to specific modules/areas/actions (e.g. project tools, inventory tools, maintenance, audit, user management), including granting all roles/access. | Not implemented |
| Permission-aware routes and actions | Enforce module/action permissions in proxy, layouts, server actions and database RLS — not just hiding nav links. | Not implemented |
| Access-change audit | Record who changed which user's role/access, when, and what changed; show in admin log/audit. | Not implemented |
| Organization/settings management | Manage organisation name, branding, currency/timezone or other app settings (currently mostly environment variables). | Not implemented |
| Admin profile / profile management | Profile page for admin plus self-service name/password update. | Not implemented |

### Existing pieces that Admin can reuse

| Existing base | Reuse |
|---|---|
| Role helpers in `lib/roles.ts` | Extend `is_inv` / `is_pm` / `is_tech` pattern with `is_admin` and admin bypass. |
| `ROLES` enum + `profiles` table | Add `ADMIN` value and admin RLS policy/helpers in a new migration. |
| Role shells / navs | Admin shell can compose nav groups from `/inv`, `/pm`, `/pm-inv`, `/tech` (or link into each area). |
| Existing Audit/Log | Base for admin-facing access/activity history once user-management events are recorded. |
| Existing module features | Admin access should expose the same implemented features listed above; no duplicate feature implementation needed. |

---

## Cross-role gaps / follow-ups

| Item | Affects | Status |
|---|---|---|
| Admin role, user management and granular permissions | All roles | Not implemented |
| Flight-case archive instead of delete | INV, PM-INV | Not implemented |
| Restore archived records from UI | INV, PM-INV | Not implemented |
| TECH scanning of PM-booked flight cases | TECH, PM, PM-INV | Not implemented |
| Self-service profile name/password change | All roles | Not implemented |
| Mobile app (React Native) | All roles | Not implemented (planned future) |

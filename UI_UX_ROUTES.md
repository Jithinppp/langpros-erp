# LangPros ERP — UI/UX Route & Component Reference

> Prompt-ready reference for redesigning or generating UI in LangPros ERP (web +
> mobile). It describes **what each route is for, which components/items belong
> on it, what actions the user can take, and how roles see the app**.
>
> Canonical visual rules live in `DESIGN.md`; feature status lives in
> `ROLES_AND_FEATURES.md`; mobile/scanning architecture lives in
> `docs/TECH_MOBILE_BLUEPRINT.md`.

---

## 1. Overall product purpose

LangPros ERP is a single operations system for an AV/event rental company. It
connects **inventory, projects, people and field movement** in one database:

- Track every owned asset: serialized items, bulk quantities, kits, numbered
  units and flight cases.
- Know where gear is, what it cost, whether it is maintained and whether it is
  available for a date window.
- Plan projects: event dates, load-in/load-out windows, venues, crew, clients
  and gear lists.
- Prevent double-booking with peak-claim availability checks.
- Move gear in the field: check out / check in stickered assets, numbered-unit
  counts and flight cases via web or mobile scanning.
- Keep one audit trail for changes, reminders and damage/write-off records.

**Product principles**

1. One record, one truth — gear is the same row on web and mobile.
2. Database/RLS enforces safety rules; UI never hides a real permission.
3. Gear stays individually visible even inside kits and project lines.
4. Designed once, shipped in slices; all roles share the same core records.
5. Operational honesty over decoration — availability, clashes, shortfalls,
   maintenance and audit history must be truthful.

**Shapes of gear**

- `serialized`: one individually tagged item.
- `bulk`: consumable/stock quantity tracked as one line.
- `kit`: virtual container of serialized assets (`kits` + `kit_items`); assets
  stay in inventory and can only be in one kit.
- `numbered unit`: individually coded model unit, optionally inside a flight
  case.
- `flight case`: container of numbered units whose case code can check the
  whole contents in/out.

---

## 2. Roles and responsibilities

| Role | Area | Landing route | Responsibilities | Can do | Cannot / notes |
|---|---|---|---|---|---|
| **INV** — Inventory Manager | `/inv` (web), mobile all-role shell | `/inv/dashboard` | Own the warehouse: stock accuracy, catalog, purchases, maintenance, labels, kits, units, cases, audit. | Full inventory CRUD, archive/import/export, project read/availability/calendar, scan lookup; web + mobile companion. | No PM project planning ops unless via PM-INV; no user admin. |
| **PM** — Project Manager | `/pm` | `/pm/dashboard` | Plan events and gear: clients, venues, projects, crew, gear lists, availability, sub-rent overflow, exports. | Full project planning/gear/crew CRUD, read-only assets/purchases/suppliers, availability, calendar; web + mobile. | No inventory write/admin; PM mobile project scanning is browse/lookup only until shared scan permission opens (existing RPCs allow TECH/INV). |
| **PM-INV** — Project & Inventory | `/pm-inv` area mirrors `/pm` + `/inv` | `/pm-inv/dashboard` | Combined manager: all PM planning + all INV inventory in one area. | Everything in PM + INV; project scan movement because INV-like. | No user/role admin (planned ADMIN). |
| **TECH** — Technician | `/tech` | `/tech/dashboard` | Field/warehouse crew: see assigned projects, scan gear in/out, confirm counts, flag missing/returned, read-only gear reference. | Assigned project scan console, counts confirm, read-only assets/kits/units/cases/maintenance; mobile camera/HID scanning. | No inventory edits, no project planning, no delete; project movement only when assigned and active. |
| **ADMIN** — Administrator (planned) | `/admin` (future) + all areas | TBD | Full access to every module plus users, roles, granular permissions, access-change audit, org settings. | Not implemented yet; mobile role map/capabilities include ADMIN ready for future. | No DB enum/RLS/route exists yet; do not claim it as shipped. |

**Shared signed-in features:** login/logout, password reset, role shell and
mobile nav, profile read-only page, global search/scan lookup, shared calendar
and availability views, shared project overview, toast/receipt feedback, audit
trail.

**Role guardrails**

- Web `login` redirects each role via `homeFor(role)`.
- `/pm/*` is PM-only; `/inv/*` is INV-only; `/pm-inv/*` is PM-INV-only;
  `/tech/*` allows TECH plus PM/INV/PM-INV gates with read/assigned controls.
- Mobile hides actions by role, but Supabase RLS/RPCs are the source of truth.
- Destructive actions use the shared confirmation dialog, never a bare click.

---

## 3. Design language (for prompts)

### 3.1 Visual world

Gemini-inspired, warm light canvas, calm headings, pill controls:

- Canvas `#FAF9F9`; white cards with soft shadows, no border boxes.
- Primary action: pale sky blue `#9DD2FF` pill with dark label; only one
  primary action per view.
- Secondary controls: chip grey `#F2F0F0` pill; text links Google blue
  `#0B57D0`.
- Semantic pastel badges: green = available/free/on-site/completed; blue =
  checked out/confirmed/info; orange = prep/repair/warning/zero-free; red =
  missing/short/clash/negative; grey = draft/retired/neutral.
- Typography: Google Sans Flex on web; weight 320–540, no uppercase/letter
  spacing except codes. Dates display `dd-MM-yyyy`, times 24-hour `HH:mm`.
- Content cards: 28px radius web; mobile uses compact 18–20px list sheets.
- Tables: minimal, no zebra stripes, no heavy borders; muted column labels and
  ink cells; whitespace and soft row hover separate rows. Horizontal scroll on
  mobile for wide tables.
- Popovers/calendars: 24px radius, `shadow-modal`, generous inner padding,
  visible gap from trigger. Select menus use `p-2` inner padding; calendar
  popups use inner padding + header breathing room.
- Inputs: full pills, white blueprint on canvas, icon inside the pill; date
  fields use react-datepicker with calendar icon inside the field.
- Mobile: compact side padding (12px gutters), system font, bottom tabs
  `Home / Projects / Scan / Profile`, online-only banners, large touch targets
  and camera scan focus.

### 3.2 UX rules (apply to every route)

- Every list page needs: title + count/subtitle, primary toolbar actions,
  filters/search, empty state with helpful next step, loading state, error state
  and pagination when long.
- Every detail page: header title + status/context, key facts, related records,
  and page-level actions grouped **top-right** (edit/export/label/delete).
- Every form: labels above controls, inline field validation, red outline for
  invalid numeric/date input (no per-row error paragraphs), disable submit when
  invalid/pending, keep server validation as final check.
- Every async read/mutation shows receipt/toast on success and readable error
  state on failure.
- Hover cards (web) for rich project/claim details; mobile uses cards/rows and
  detail screens.
- Accessibility: focusable controls, visible focus outlines, semantic labels,
  adequate contrast, hit targets ≥44px.
- Never invent capabilities or fake notifications/stats.
- Mobile is online-first: when offline show banner, keep already-loaded data
  visible where possible, disable network actions, never pretend an offline
  write succeeded.

---

## 4. Web application shell

### 4.1 Shared shell

- **RoleShell** left sidebar 288px white rail with brand/org name, grouped nav,
  user/profile footer; mobile top bar + horizontal scroll nav + header search;
  canvas-coloured top bar with pill search and sign-out chip.
- Active nav row: chip-grey pill, 540 weight.
- Toast layer uses pastel receipt toasts.
- Shared components: `RoleShell`, nav components (`app/{inv,pm,tech}/nav.tsx`),
  `SearchBox`/`ShellSearch`, `OrgName`, `PlainCopy`, `ConfirmAction`,
  `EntityModal`, `SelectMenu`, `DateField`, `Pagination`, `StatusBadge`,
  `Badge`, `Button`, `Input`, `Textarea`, `Table`, `HoverCard`,
  `AssetTableRows`, `DetailGrid`, `AssetLabel`, `LabelButtons`,
  `GearAddTable`, `KitProjectGroup`, `GearLineGroup`, `NumberedModelGroup`,
  `GearAddSection`, `Receipt`/toast.

### 4.2 Navigation groups

- **INV** (`/inv/*`): Daily → Dashboard, Calendar, Assets, Availability,
  Maintenance; Gear → Kits, Numbered units, Purchases, Flight cases,
  Sub-rented; Setup → Catalog, Locations, Suppliers, Log.
- **PM** (`/pm/*`): Daily → Dashboard, Calendar, Projects, Availability; Gear →
  Assets, Purchases, Sub-rented; Setup → Clients, Suppliers, Venues, Utils.
- **PM-INV** (`/pm-inv/*`): mirrors the combined INV + PM nav under
  `/pm-inv/...`; links preserve the active area.
- **TECH** (`/tech/*`): Daily → Dashboard, Calendar, Projects; Gear → Assets,
  Numbered units, Kits, Flight cases, Maintenance (read-only); Schedule →
  Calendar/Availability etc.

---

## 5. Web routes catalog

> Area aliases: `/pm-inv/*` pages are thin re-exports of the corresponding
> `/pm/*` or `/inv/*` page component in `app/pm-inv/`. Their purpose, items and
> actions are the same as the canonical route below; links switch to the
> `/pm-inv` URL prefix through `areaHref`.

### 5.1 Auth, redirects and shared routes

| Route | Purpose | Components / items | Actions & notes |
|---|---|---|---|
| `/` | Role home redirect. | No UI. | Redirects signed-in role to `homeFor(role)`: `/inv/dashboard`, `/pm/dashboard`, `/pm-inv/dashboard`, `/tech/dashboard`; otherwise `/login`. |
| `/login` | Sign in to the ERP. | Glow backdrop, `OrgName`, white card, `Welcome back` title, email input, password input, primary sign-in button, forgot-password link, error banner. | Supabase email/password login; redirect by role. |
| `/reset-password` | Set new password after recovery link; also handles expired link state. | Logo/org name, card title `Set a new password`, password input, submit; loading/expired states. | Supabase recovery session → update password. |
| `/no-access` | Friendly role-gate denial. | Glow backdrop, white card, `No access`, signed-in role info, single button back to own area or sign in. | No forms. |
| `/projects/[id]` | Shared read-only project overview opened from calendar/availability links. | Project title/job/status, detail grid, crew, gear overview, dates, venue/notes. | Read-only; links into role area where allowed. |
| `/(auth)/actions.ts` | Auth server actions. | Login, logout, update password. | Server-side session cookie actions. |
| `no-access` layout/guards | Role area gates in layouts. | Guard redirects unauthorized roles to `/no-access` or own home. | PM/INV/PM-INV/TECH gates; RLS backend enforcement. |

### 5.2 INV — Inventory area (`/inv`)

| Route | Purpose | Components / items | Actions & notes |
|---|---|---|---|
| `/inv/dashboard` | Daily warehouse overview. | Page title, summary cards (total assets, serialized, bulk, kits/low stock, maintenance due), Low stock list, Due maintenance list. | Click cards/rows to assets/maintenance; quick nav. |
| `/inv/calendar` | Read-only month view of all project load windows and crews. | Shared month calendar grid, project chips with status colours, project hover cards, month navigation. | Click project → shared project overview/detail; jump to availability. |
| `/inv/assets` | Full asset inventory list and search. | Title/count, Add asset button, filters (kind/category/location/status/low stock/exact), search, paginated table (Name, Tag, Kind, Serial/Qty, Location, Status, actions), archive/import/export links. | Row → asset detail; add/edit/archive; export CSV; exact scanner tag jumps to asset. |
| `/inv/assets/new` | Create serialized or bulk asset. | `AssetForm`: Basics (kind, name, model picker by category, serial, barcode, supplier serial, bulk quantity/min stock), Status & location (status, condition, ownership, location), Purchase & documents (No purchase / Existing invoice / New purchase pills; supplier/new supplier, invoice no/date/total; case number, purchase cost, warranty until datepicker), Notes, Cancel/Save. | Creates asset + purchase/supplier optionally; server validation; redirects to asset list with receipt. |
| `/inv/assets/[id]` | Complete asset record. | Header actions (edit modal, label print, archive/delete), facts grid, photos gallery with upload/delete, documents list upload/delete, purchase link, kit membership badge, project booking history, maintenance schedules/records, movement/audit history, damage report/write-off actions. | Edit fields, upload/delete media/docs, log maintenance, print label, delete/archive, write off. |
| `/inv/assets/archived` | Archived/soft-deleted asset list. | Archived rows with details and actions. | Permanent delete only (restore is manual DB / future). |
| `/inv/kits` | Kit container list. | New kit modal trigger, table rows Kit (name + asset breakdown: `N assets · TAG · NAME, …`), Category, Assets count. | Create kit (category + name only), open kit detail; edit/delete from detail. |
| `/inv/kits/[id]` | Kit builder / contents manager. | Header title, category/container badges, delete kit confirm; **Assets in this kit** table with select-all checkbox, per-row checkbox, remove selected bulk action, per-row remove; **Add assets to kit** (search, model-grouped table, expandable individual assets, quantity+add per model, checkboxes, bulk Add to kit, pagination 20 groups). | Add/remove exact assets, bulk add/remove, kit stays virtual (assets remain in inventory). |
| `/inv/devices` | Numbered units landing + unit browser. | Model summary table (Model, Category, Units) with counts; search switches to filtered unit table; selected model view: Code, Model, Serial, Location, Status with pagination 100; toolbar Archived, Flight cases, Export CSV, Add units; model delete range dialog. | Search unit code/serial, open model unit list, add units, export, range-delete units. |
| `/inv/devices/new` | Bulk-add numbered units for a model. | Form model/category/quantity/serials (one per line)/location/notes + optional Purchase block (existing invoice or new supplier/invoice/date/total). | Creates units/codes, optional purchase, redirects with receipt. |
| `/inv/devices/[id]` | Numbered unit detail/edit. | Unit code, serial, status, model, location, case assignment, notes, purchase info; retire/reinstate; print label; audit/history. | Edit fields, move case/location, retire/reinstate, print label. |
| `/inv/devices/archived` | Archived units browser. | Archived unit table/cards. | Permanent delete; codes never reused. |
| `/inv/cases` | Flight case list. | Add flight case modal trigger, table Case code/name, Location, Units count; row links detail; archive/delete guards. | Create/edit case, open case detail, print label. |
| `/inv/cases/[id]` | Flight case detail and contents. | Case header fields (code/name/location), QR/barcode label actions, contents list with unit codes, add units panel by model+quantity or unit codes, remove unit action, delete guard. | Manage case membership, print stickers; case scan moves whole contents. |
| `/inv/purchases` | Purchase invoices list. | Searchable/paginated table invoice no, supplier, purchase date, total, linked item count. | Open purchase detail; linked from assets/units. |
| `/inv/purchases/[id]` | Invoice detail. | Invoice facts (supplier, invoice no, date, total), list of assets and numbered units bought with links. | Read-only record view. |
| `/inv/suppliers` | Supplier directory. | Supplier cards/table with contact info; add/edit/archive; bulk archive; archived link; purchase/rental links. | CRUD suppliers, archive; view archived. |
| `/inv/suppliers/archived` | Archived suppliers. | Archived supplier rows. | Permanent delete. |
| `/inv/subrent` | Sub-rented inventory list. | Active sub-rental items with model, supplier, quantity, rate, notes/status; add/edit modal; archive/bulk archive. | Manage borrowed-in stock; used for project sub-rent overflow. |
| `/inv/subrent/archived` | Archived sub-rent records. | Archived rows. | Permanent delete. |
| `/inv/catalog` | Catalog taxonomy manager. | Categories/subcategories tree/list, Add category, New model form, Models in selected category table (make/name/rates/weight/dimensions/replacement cost/is_numbered); delete guards. | Create/edit/delete categories/models; codes drive asset tag prefix. |
| `/inv/locations` | Storage hierarchy manager. | Nested location tree (warehouse/rack/shelf), add child, rename, delete with guards; location counts. | CRUD nested locations. |
| `/inv/maintenance` | Maintenance operations. | Due/overdue schedules, upcoming schedules, recent maintenance records; Log maintenance form (asset, type, date, cost, performed by, description); Create recurring schedule form (asset, name, type, frequency, interval, first due, notes). | Log service/repair, create schedules, view history; due dates auto-advance. |
| `/inv/audit` | Audit/log ledger. | Title Log, entity filter pills, paginated log table (timestamp, actor, entity, action, details). | Filter by entity; read-only history. |
| `/inv/profile` | Signed-in account profile. | Name, email, role label, member-since date; read-only. | Profile editing/user admin future work. |
| `/inv/assets/export` | CSV export route handler. | File download. | Export inventory CSV or template; dates use `yyyy-mm-dd` storage format. |
| `/inv/devices/export` | Numbered units CSV export route handler. | File download. | Export unit list. |

### 5.3 PM — Project Management area (`/pm`)

| Route | Purpose | Components / items | Actions & notes |
|---|---|---|---|
| `/pm/dashboard` | Planner's daily overview. | Title, summary cards, active/loading jobs, live now, gear still out, **Next two weeks**, **Needs a hand**, past-event warning alert. | Open project detail; jump calendars/availability. |
| `/pm/calendar` | Month planning calendar. | Shared month view of project load windows with status colours, project chips, hover cards (client/event/dates/venue/PM/crew), links. | Click project detail; browse months. |
| `/pm` | Projects list. | Search job/event/client; columns Job, Client, Event, PM, Status, Load-in, Load-out; pagination; New project CTA; soft-deleted excluded. | Create project, open detail; PM-INV mirror keeps area. |
| `/pm/new` | New project form. | `ProjectForm`: client select, type select, event name, calendar colour picker, event start/end datetime pickers, load-in/load-out datetime pickers with cross-date bounds + live date errors, venue select autofills address/map, hall, address, city, Maps link, notes, Cancel/Create. | Client-side live validation + server final validation; creates project & job ID; redirects detail. |
| `/pm/projects/[id]` | Main project planning workspace. | Header job/event/status + actions (Edit details modal, Export PDF/Excel, Delete confirm); detail grid; status control; crew assignment (add/remove technician); **Gear list** grouped rows (serialized model groups expandable, kits with child asset rows, numbered model groups with cases/loose counts, bulk/subrent; bulk checkbox select/remove; quantity/notes line editor; scan badges out/back); **Add gear** sections Serialized (model groups + expandable assets + quantity/add + checkboxes/bulk add), Kits, Bulk stock, Numbered units (models + flight cases; availability/clash/project hover cards; pagination); sub-rented overflow; Returns/shortfalls + mark missing; Gear history. | Add/remove/edit gear, kits, cases, counts; manage crew/status; exports; delete project. Add gear validates availability/clashes/kit all-or-nothing/server recheck. |
| `/pm/availability` | Period availability overview. | Period From/To date pickers, search, exact-match toggle, Check button; result table Item, Claims in period, Stock, Free; only items claimed by active projects in period; peak simultaneous claims; project/claim hover cards; explanatory footer. | Change period/search; inspect claims; open project. |
| `/pm/assets` | Read-only asset list. | Shared `AssetReadOnlyList`: title/count, All/Serialized/Bulk pills, search, grouped table (Name, Tag, Kind, Serial/Qty, Location, Status), pagination 50; scanner exact match jumps direct. | Read-only; row opens read-only asset detail. |
| `/pm/assets/[id]` | Read-only asset record. | Asset facts, photos, documents, purchase link, service/maintenance history; no inventory edit buttons. | Read-only view. |
| `/pm/purchases` | Read-only purchase list. | Invoice rows (invoice no, supplier, date, total). | Open read-only purchase detail. |
| `/pm/purchases/[id]` | Read-only invoice detail. | Invoice facts, assets/units bought. | Read-only. |
| `/pm/subrent` | PM sub-rented inventory. | Sub-rent list and add/edit modal (PM cannot archive/delete; archive is INV-only). | Add/edit sub-rent options for project overflow. |
| `/pm/suppliers` | PM supplier directory. | Supplier rows/forms with contacts; add/edit/archive. | Manage suppliers visible to planning; archived remains INV-managed. |
| `/pm/clients` | Clients manager. | Client list, add/edit/delete dialogs with name, contact, email, website, notes. | CRUD clients; used by projects. |
| `/pm/venues` | Venues manager. | Search/list of venues with address, contact, map link, passes/PPE flags/requirements; add/edit/delete. | CRUD venues and map autofill source. |
| `/pm/utils` | Project type utilities. | Project types list, add/edit/delete form (name, code, description). | Manage runtime project types. |
| `/pm/profile` | PM account profile. | Name, email, role, member-since. | Read-only. |
| `/pm/projects/[id]/export/[format]` | Project export route handler. | PDF or Excel download. | Uses project details + grouped gear rows; dates displayed `dd-MM-yyyy HH:mm`. |

### 5.4 PM-INV — Combined area (`/pm-inv`)

PM-INV reuses the exact INV and PM components under the `/pm-inv` URL prefix.
Include all mirrored routes:

- Mirror of PM: `/pm-inv/dashboard`, `/pm-inv/calendar`, `/pm-inv/projects`,
  `/pm-inv/projects/new`, `/pm-inv/projects/[id]`,
  `/pm-inv/projects/[id]/export/[format]`, `/pm-inv/availability`,
  `/pm-inv/assets`, `/pm-inv/assets/[id]`, `/pm-inv/purchases`,
  `/pm-inv/purchases/[id]`, `/pm-inv/subrent`, `/pm-inv/suppliers`,
  `/pm-inv/clients`, `/pm-inv/venues`, `/pm-inv/utils`, `/pm-inv/profile`.
- Mirror of INV: `/pm-inv/assets/new`, `/pm-inv/assets/archived`,
  `/pm-inv/assets/export`, `/pm-inv/kits`, `/pm-inv/kits/[id]`,
  `/pm-inv/devices`, `/pm-inv/devices/new`, `/pm-inv/devices/[id]`,
  `/pm-inv/devices/archived`, `/pm-inv/devices/export`, `/pm-inv/cases`,
  `/pm-inv/cases/[id]`, `/pm-inv/catalog`, `/pm-inv/locations`,
  `/pm-inv/maintenance`, `/pm-inv/audit`, `/pm-inv/suppliers/archived`,
  `/pm-inv/subrent/archived`.
- `/pm-inv/page.tsx` redirects/mirrors PM projects; layout shows combined nav
  and preserves area on links. Purpose/components/actions match canonical
  routes above.

Key UX note: every link, redirect and post-action `revalidatePath` in this area
must preserve `/pm-inv` so a combined manager never gets kicked to `/inv` or
`/pm`.

### 5.5 TECH — Technician area (`/tech`)

| Route | Purpose | Components / items | Actions & notes |
|---|---|---|---|
| `/tech` | Shortcut to projects. | Redirect. | Sends user to `/tech/projects`. |
| `/tech/dashboard` | Technician field home. | Counts (my jobs, items/units/counts still out), **Live and upcoming** assigned jobs cards with status/dates/venue, **Still in your hands** gear list, links to project scan consoles. | Open assigned project/scan; read-only overview. |
| `/tech/projects` | Tech project directory split into Active/Past. | Search/rows with job ID, client · event, load dates, status badge, `you're on it` badge; read-only notice? no. | Open project scan console. |
| `/tech/projects/[id]` | Field scan console for one project. | Header job/event/status/assigned-role badge; detail grid; progress (`out of N items out · counts confirmed x/y`); **Scan bar** (asset tag input + Scan; open checkout→check-in, else planned→checkout; assigned-only active); **Gear list** with per-item out/back badges and Check in / Check out + optional note; **Subrented gear** section; **Scan flight cases** search/scan box with case hits and Check case out / Check case in confirm; **Counts** section with Count out / Count in forms; **Gear history** movement rows. | Assigned TECH (plus role gates) can move gear for active project; frozen projects blocked; server RPC errors shown via redirect receipt. |
| `/tech/assets` | Read-only asset browser. | `AssetReadOnlyList`: search, filter pills, grouped asset table, pagination 50; scanner tag jump. | Open read-only asset detail. |
| `/tech/assets/[id]` | Read-only asset detail. | Facts, photos, documents, purchase link, maintenance history, public/read-only styling. | Read-only. |
| `/tech/kits` | Read-only kit browser. | Kit table/list name, category, assets summary, count; detail modal/list of contents. | View contents before moving gear. |
| `/tech/units` | Read-only numbered units list. | Search, table Code, Model, Case, pagination 100. | Read-only reference. |
| `/tech/cases` | Read-only flight cases list. | Table Case code/name, Unit codes, Count; detail modal. | View what a case scan will move. |
| `/tech/calendar` | Shared calendar read-only. | Month calendar project windows, hover/detail links. | Read-only project navigation. |
| `/tech/availability` | Shared availability period view. | Date From/To, search, exact-match toggle, availability table with claim/project hover cards. | Period filter/search; read-only. |
| `/tech/maintenance` | Maintenance read-only view. | Due/overdue schedules, upcoming, recent records. | Read-only; INV logs work. |
| `/tech/profile` | Tech account profile. | Name, email, role, member since. | Read-only. |

### 5.6 Shared / technical routes

| Route | Purpose | Components / items | Notes |
|---|---|---|---|
| `/projects/[id]` | Shared project detail outside role areas (calendar/availability links). | Read-only project detail, crew, gear overview. | Does not grant mutations; links respect role. |
| `/inv/assets/[id]/label` | Printable asset sticker page. | Label preview SVG (QR or Code 128), print buttons, back link; `?format=qr|barcode`. | Also `/pm-inv/assets/[id]/label`. |
| `/inv/devices/[id]/label` | Printable numbered-unit sticker. | Code/name label preview + print/back. | Also `/pm-inv/devices/[id]/label`. |
| `/inv/cases/[id]/label` | Printable case sticker. | Case code/name label preview + print/back. | Also `/pm-inv/cases/[id]/label`. |
| `route.ts` exports | CSV/PDF/Excel downloads. | Asset CSV/template, device CSV, project PDF/Excel exports. | Route handlers, not UI screens; generated dates follow app date format. |
| `components/asset-read-only-list` | Shared read-only asset page used by TECH/PM. | Filters/search/table/pagination/read-only detail links. | PM/TECH cannot edit from it. |
| `components/calendar-month` | Shared month calendar widget. | Month grid, project chips, hover card details, navigation. | Used by INV/PM/TECH calendar routes. |
| `components/availability-view` | Shared period availability widget. | From/To date fields, search, exact toggle, result table, claim hover links, explanatory copy. | Used by INV/PM/TECH availability routes. |

---

## 6. Mobile app routes catalog (`mobile/`)

### 6.1 Mobile shell and global behavior

- Expo React Native + Expo Router + Supabase JS (real DB + RLS, no mock data).
- Bottom tabs: **Home · Projects · Scan · Profile**.
- Global providers: `NetworkProvider` (online-only detection via NetInfo),
  `AuthProvider` (Supabase session + `profiles` role), theme/capability helpers.
- **Online-only**: no offline cache/queue. Offline banner appears on every
  `Screen`; network loads skip/show connect message; login, reset password,
  scanning, lookup and project movement are disabled. Existing loaded data may
  remain visible but is not updated.
- Shared UI components in `src/components/ui.tsx`:
  - `Screen` (safe-area + compact 12px gutters + offline banner)
  - `OfflineBanner`
  - `PageHeader` (compact 24px title, back button, right slot)
  - `Card` (white soft-shadow surface, optional press)
  - `Pill`, `StatusPill`
  - `PrimaryButton` (sky pill), `GhostButton` (chip pill)
  - `Field` (pill input), `SearchField` (compact search with icon/clear)
  - `ErrorBanner`, `SuccessBanner`
  - `LoadingView`, `EmptyState`, `InfoRow`
  - `TableShell`, `TableHeadRow`, `TableDataRow`, `tableStyles`
  - `textStyles`
- Shared lib: `auth.tsx` (session/profile/signIn/signOut/refreshProfile),
  `network.tsx` (`useOnline`), `supabase.ts` (client, `exactLike`,
  `rpcMessage`), `data.ts` (live queries for projects, gear, assets, kits,
  units, cases, dashboard stats), `scan.ts` (project scan + global lookup via
  existing RPCs), `roles.ts` (role labels/capabilities), `theme.ts` (Gemini
  tokens, status tones), `format.ts` (`dd-MM-yyyy`, `HH:mm`).

### 6.2 Mobile route catalog

| Route/file | Purpose | Components / items | Actions, role behavior, states |
|---|---|---|---|
| `/` (`src/app/index.tsx`) | Session bootstrap and redirect. | Loading screen. | Session+profile → tabs Home; otherwise `/login`. |
| `/login` (`src/app/login.tsx`) | Mobile sign-in. | Brand badge/title/subtitle, offline banner, error/success banners, Email + Password `Field`s, `Sign in` `PrimaryButton`, Forgot password link, footer note. | Supabase sign-in; disabled offline/unconfigured; redirects Home. |
| `/reset-password` (`src/app/reset-password.tsx`) | Request password reset email. | Header back, copy, email field, Send reset link, Back to sign in, offline/error/success banners. | Calls Supabase reset email; disabled offline; client-side validation. |
| `/(app)/(tabs)/home` (`home.tsx`) | Role-aware daily home. | **Top header**: avatar initials, `Good morning/afternoon/evening`, small truncated email; no name/role/scan button. **Scan card**: title, short role copy, Open scanner button (disabled offline). **Stat cards** by role (TECH: My jobs; PM: Active/Assigned projects; INV/PM-INV: assets, kits, units, cases, active/assigned projects). **Gear shortcut grid**: Assets, Kits, Numbered units, Flight cases. **My/Recent projects** compact cards. Offline connect card when no stats. | Navigate to Scan, gear lists, projects; sign out lives on Profile only. Role controls which stats/scan copy display. |
| `/(app)/(tabs)/projects` (`projects.tsx`) | Mobile project directory matching web tech projects. | Compact header `Projects` + `N active · N past`; compact `SearchField`; white rounded sheets **Active projects** / **Past projects** with count; divided rows: job ID monospace, client · event, dates, status pill, optional `You're on it` pill; past rows faded; empty/search states; offline/error/loading. | Tap row → project detail. Search job/event/client/venue/status. Offline shows connect message when empty. |
| `/(app)/(tabs)/scan` (`scan.tsx`) | Camera/manual scanning + project movement or global lookup. | Header `Project scan`/`Scan gear` with role pill; project-mode card (explain rules, Open project, Switch to lookup); offline notice card; camera viewfinder (QR/Code128/Code39/EAN13) or permission/offline state with Allow camera button; result card (success/check-in blue/green, error red; title/code/message + Open asset / View flight cases / View numbered units); manual card `Field` + primary button (Enter submits for USB/Bluetooth HID scanner). | **With `projectId`**: scans asset tag → open checkout check-in; planned asset check-out; case code → case check-in/out; unit code explains case restriction. **Without projectId**: resolve asset tag/case code/unit code and open details. Offline disables camera/scan button. Haptics success/error. Result persists until next scan. |
| `/(app)/(tabs)/profile` (`profile.tsx`) | Account/identity tab replacing More. | Header Profile; avatar, full name, small email, role pill; role summary; **Access on this account** list (project scanning/global lookup/project planning/inventory management/user management) + note roles managed in web; Refresh profile, Sign out buttons. | Refresh Supabase profile; sign out. Offline banner via Screen. No gear links. |
| `/(app)/projects/[id]` (`projects/[id].tsx`) | Project detail + gear status + scan entry. | Header job ID, event name, status pill, back; assigned TECH pill; Details card (client, type, event times, load window, venue/hall, address, notes); **Gear scanning** card (copy changes by frozen/canProjectScan/role; Scan this project CTA for INV-like or assigned TECH on active project; Look up a gear code button); **Gear list** rows with label, model/subrent/qty subline, Planned/Out/Back status pills; empty state; loading/error/offline states. | Refetches on focus (after scan/back). Scan CTA navigates to Scan tab with `projectId`; lookup opens Scan tab without project. Frozen projects disable scanning. |
| `/(app)/assets` (`assets/index.tsx`) | Read-only asset list matching web table. | Header `Assets` + total/read-only; filter pills All/Serialized/Bulk; compact search; `TableShell` horizontally scrolling table columns Name (+ model subtext), Tag, Kind, Serial/Qty, Location, Status; pager 50/page; loading/error/empty/offline states. | Search/filter/paginate; tap row → asset detail. |
| `/(app)/assets/[id]` (`assets/[id].tsx`) | Read-only asset detail. | Header asset tag, name/model, status pill; kind/condition/ownership pills; Details card (model, location, serial, barcode, supplier serial, bulk stock, case number, warranty, notes); Purchase card (invoice, supplier, date, total, purchase cost); read-only footer. | Display only; offline/not-found states. |
| `/(app)/kits` (`kits/index.tsx`) | Kit browser table. | Header Kits count/read-only; `TableShell` columns Kit, Category, Assets (up to 3 labels +N), Count; row tap → kit detail; offline/error/empty. | Browse; tap row. |
| `/(app)/kits/[id]` (`kits/[id].tsx`) | Kit contents detail. | Header kit name/category; Assets card listing each asset label, status pill, Open link; empty state; offline/not-found. | Tap Open → asset detail. |
| `/(app)/units` (`units.tsx`) | Read-only numbered units table. | Header `Numbered units` count/page/read-only; compact search; `TableShell` columns Code, Model, Serial, Location (+ via case code subtext), Status; pager 100/page; offline/error/empty. | Search/paginate. |
| `/(app)/cases` (`cases.tsx`) | Read-only flight cases table. | Header `Flight cases` count/read-only; `TableShell` columns Case (code + name), Units (up to 4 unit codes +N), Count; offline/error/empty. | Browse; no mutations. |
| `/(app)/_layout.tsx` | Auth guard for signed-in stack. | Loading/redirect/ no-profile error/sign-out fallback. | Requires session + ERP profile. |
| `/(app)/(tabs)/_layout.tsx` | Bottom tab navigator. | Four tabs Home, Projects, Scan, Profile with Ionicons; Gemini active/inactive colors; white tab bar. | Role-aware content lives inside screens; all roles see tabs. |
| `mobile/src/app/_layout.tsx` | Root providers. | `NetworkProvider`, `AuthProvider`, status bar, root Stack. | Global online/auth state. |

### 6.3 Mobile backend/query map (for state design)

- Auth: Supabase `auth.signInWithPassword`, recovery email, session persisted
  in AsyncStorage; profile from `profiles` (`id, full_name, role`).
- Home/Projects: `projects`, `clients`, `project_types`, `venues`,
  `project_assignments`, counts from `assets`, `kits`, `numbered_units`,
  `unit_cases`.
- Project detail: `project_items` (+ `assets`, `models`, `unit_cases`, `kits`,
  `suppliers`), `checkouts` (open/back state).
- Assets/Kits/Units/Cases: `assets`, `models`, `locations`, `kits`,
  `kit_items`, `numbered_units`, `unit_cases`.
- Scan: `assets`, `unit_cases`, `numbered_units`, `checkouts`,
  `project_items`; RPCs `checkin_asset`, `checkout_asset`, `checkin_case`,
  `checkout_case`.
- No offline writes; offline UI limits scanning/login/reset/refresh.

---

## 7. Core UX flows to preserve in redesigns

1. **Inventory setup:** Catalog category code → model → asset/units → labels
   printed QR/Code128 → location/purchase/maintenance. Kits built from
   serialized assets.
2. **Project planning:** New project with dates/venue → availability check →
   Add gear (serialized exact/group, kits expand to child lines, bulk quantity,
   numbered models, flight cases) → sub-rent overflow → crew → exports.
3. **Availability:** Pick period + optional exact search → only items claimed
   by active projects → peak simultaneous claim → free/short badge + claim
   project hover card.
4. **Field movement (web/mobile):** Assigned tech opens project → scans asset or
   case → open checkout checks in, planned item checks out, unplanned/frozen/
   unassigned rejected with reason → counts confirmed out/in → missing/write-off
   handled by PM/INV.
5. **Kits:** Create kit (category + name) → add/remove exact assets or model
   quantity in kit builder → book kit on project as child asset lines grouped
   under kit → remove kit lines atomically.
6. **Purchases:** Asset/unit form purchase mode pills: No purchase / Existing
   invoice / New purchase (supplier select or new supplier, invoice no/date/
   total) → purchase records linked from asset/unit/purchase detail.
7. **Auth & access:** Role login → role landing → role shell/mobile tabs →
   server actions/RLS enforce permissions; `/no-access` for wrong area.

---

## 8. Prompt checklist for redesigning a route

When using this file as a prompt, include:

- Route path, platform (web/mobile), and target role(s).
- Page goal (from the route table) and primary action vs secondary actions.
- Exact data fields/components/columns/controls to show.
- Role visibility and disabled/hidden states.
- Empty, loading, error, offline (mobile), success receipt states.
- Required responsive behavior (web desktop sidebar; web mobile horizontal nav;
  mobile bottom tabs, compact gutters, horizontally scrollable tables).
- Use Gemini tokens/components from `DESIGN.md` and the shared UI components
  above; do not invent new colors, fake stats, native dropdowns or select
  controls where SelectMenu is required.
- Keep destructive confirms and action placement top-right on detail pages.

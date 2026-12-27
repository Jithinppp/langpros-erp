# LangPros ERP — Handover

Last updated: 2026-12-27
Repo: `/Users/jithin/dev/langpros-erp`
Branch: `feat/serialized-by-model`
HEAD at handover: `0f2f3a7 style(web): redesign around black off-white violet system`

## 1. What this project is

LangPros ERP is an inventory, project and checkout system for an AV rental company.
It is one Supabase backend (Postgres + Auth + Storage + RLS) with two clients:

- **Web app** (`/`): the full ERP for INV, PM, TECH and PM-INV roles.
- **Mobile app** (`mobile/`): Expo React Native companion for all roles, focused on
  project lookup and QR/barcode scanning. It talks directly to Supabase; it never
  imports Next.js server code or calls Server Actions.

Roles currently live in the database and web app: `INV`, `PM`, `TECH`, `PM-INV`.
`ADMIN` is planned, has placeholder mobile role support, and is **not implemented**
in Postgres/web yet.

## 2. Quick start

### Web app

```bash
cp .env.local.example .env.local   # fill Supabase URL + anon key, org, currency, timezone
npm install
npm run dev                        # http://localhost:3000
```

- Node dependencies already installed in this workspace. If you run a server for
  verification, **never use ports 3000–3010** (the user's ports); use `>=3011` and
  kill it before finishing.
- Next.js is **v16.4.6** with breaking changes versus older versions. Before writing
  Next.js code, read the relevant guide in `node_modules/next/dist/docs/` (also
  stated in `AGENTS.md`).

### Mobile app

```bash
cd mobile
cp .env.example .env.local         # fill EXPO_PUBLIC_SUPABASE_URL + EXPO_PUBLIC_SUPABASE_ANON_KEY
npm install
npm start                          # Expo Go / simulator / emulator
```

`mobile/.env.local` exists locally and is git-ignored; recreate from
`mobile/.env.example` if missing. Use the same Supabase URL and anon key as web.

### Commands

| Area | Command | Notes |
| --- | --- | --- |
| Web | `npm run typecheck` | `tsc --noEmit` |
| Web | `npm test` | Vitest pure-logic tests in `lib/*.test.ts` |
| Web | `npm run build` / `npm run dev` | Next.js |
| Web | `npm run lint` | ESLint |
| Mobile | `cd mobile && npm run typecheck` | TypeScript |
| Mobile | `cd mobile && npm run lint` | Expo lint (no mobile unit tests configured) |
| Mobile bundle check | `cd mobile && npx expo export --platform ios --output-dir .expo-export-check` | Delete `.expo-export-check` afterwards |

## 3. Database and Supabase

- Schema and RLS live in `supabase/migrations/` (`0001` … `0053`).
- Types are hand-written in `lib/types.ts`; regenerate later with Supabase CLI if desired.
- `supabase/seed.sql` is optional sample data; it also advances the asset-tag sequence.
- First user: create in Supabase Auth, then promote via `profiles.role`
  (`update public.profiles set role = 'PM-INV' where id = '<uuid>';`).
- **Pending manual step:** verify all migrations through `0053_perf_indexes.sql`
  are applied in the Supabase SQL editor / CLI. The index migration `0053` was
  written but not confirmed applied. Also verify `0050`–`0052`:
  - `0050_project_flight_cases.sql` — book flight cases on project lines.
  - `0051_kits.sql` — kits become first-class containers (`kits`, `kit_items`);
    **this migration clears old kit-as-asset rows first**, so review before running
    on data you care about.
  - `0052_kit_items_id.sql` — adds `kit_items.id` required by the shared audit trigger.
  - `0053_perf_indexes.sql` — indexes for audit/log paging and open checkouts.

Security boundary: RLS and Postgres RPCs enforce access and business rules. Mobile
uses existing RPCs such as `checkout_asset`, `checkin_asset`, `checkout_case` and
`checkin_case` for project gear movement. Complex mutations still implemented in
web Next server actions (project gear add/remove, purchase save, imports, guarded
deletes) need shared RPCs before mobile can offer full editing. Do not reimplement
availability/clash rules in the app.

## 4. Current state

### Web (shipped)

Full role shells for INV, PM, TECH and PM-INV under `app/inv`, `app/pm`,
`app/tech`, `app/pm-inv`, plus login/reset and shared `/projects` detail routes.

Key capabilities:

- Inventory: assets (serialized, bulk, kits), numbered units/devices, flight cases,
  maintenance, purchases, suppliers, catalog, locations, sub-rentals, audit log,
  availability/calendar, labels and exports.
- Projects: project CRUD, clients, venues, utils, gear planning and assignment,
  flight cases, purchases/suppliers, exports, completion/missing gear.
- TECH: assigned projects, project detail, scan console, assets/kits/cases/units,
  maintenance, availability/calendar.
- PM-INV: combined role with own route tree.
- Serialized-by-model grouping, kit contents/add-assets tables with pagination,
  bulk gear actions, 100-per-page pagination for numbered units and inventory lists.
- Dates display as `dd-MM-yyyy` and 24-hour `HH:mm`; date inputs use
  `react-datepicker` with project date bounds.
- Performance pass: batched gear actions, parallel queries, asset pagination, and
  migration `0053` indexes.

Latest committed web commits:

- `6bb8ed6 style(web): apply Neobank-inspired design system and Sora font`
- `0f2f3a7 style(web): redesign around black off-white violet system`

### Mobile (Expo SDK 58 / React Native 0.88 / React 19)

Routes:

- Auth: `login`, `reset-password` (Neobank styling: lime logo tile, light-grey
  rounded fields, focus outline, black pill CTA, keyboard-safe scrolling).
- Tabs: Home, Projects, Scan, Profile.
- Detail/screens: project detail, assets list/detail, kits list/detail, numbered
  units, flight cases, profile/sign out.
- Role-aware dashboard with black summary card, lime accents, quick links, recent
  projects and all-role capabilities (TECH/INV/PM/PM-INV; ADMIN placeholder).
- Scanning: `expo-camera` QR/Code 128 + manual entry. Project scan follows existing
  web one-motion rule: open checkout checks in, planned item checks out, cases move
  all contained numbered units. Global lookup resolves asset tag, case code or unit
  code read-only and opens the item.
- Online-only by explicit user decision: NetInfo offline banner/state; no offline
  queue or SQLite sync. Keep it online-only unless the user changes that decision.
- Keyboard safety: shared `Screen` wraps content in `KeyboardAvoidingView`; forms
  use scrollable `ScrollView` with keyboard dismiss/persist-tap settings; tabs hide
  on keyboard; Android `softwareKeyboardLayoutMode: "resize"`; login scrolls focused
  fields into view.

Mobile roadmap and known gaps are documented in `docs/TECH_MOBILE_BLUEPRINT.md`.
Not built yet on mobile: shared scan RPC (`scan_project_code` / `resolve_scan_code`
+ scan log/idempotency), full INV/PM write flows, ADMIN role/permissions, web
scanner polish, offline queue (intentionally omitted).

## 5. Uncommitted working-tree state (do not revert)

The working tree currently contains user-owned work-in-progress in addition to the
committed HEAD. `git status` shows roughly 35 entries:

- Modified/web theme/component files including `app/globals.css`, `app/layout.tsx`,
  role navs, `components/ui/*`, `components/role-shell.tsx`, `components/org-name.tsx`,
  `components/confirm-action.tsx`, `components/entity-modal.tsx`,
  `components/line-form.tsx`.
- Deleted in the working tree: `DESIGN.md`, `ROLES_AND_FEATURES.md`,
  `UI_UX_ROUTES.md`.
- Modified `AGENTS.md` and `todo.md`.
- Untracked: `expo/`, `gemini/`, `opencode.json`.

Treat all of these as the user's local changes. **Never revert, overwrite, or
stage them accidentally.** When committing, stage explicit paths. The committed
web theme (`0f2f3a7`) and what is on disk may differ because of this uncommitted
work; ask the user before assuming which design direction is current. `DESIGN.md`
exists in HEAD (Neobank refresh + older Gemini notes) but is deleted in the
working tree.

`UI_UX_ROUTES.md` is subject to a user rule: if restored/present, keep it plain
text under 5000 characters. It is currently deleted locally; confirm with the user
before recreating it.

## 6. Local testing and UI rules (must follow)

From `AGENTS.md` and explicit user instructions:

- **Never open Chrome or any browser yourself** to take screenshots or test UI.
  The user tests UI visually themselves.
- **Never run dev servers on ports 3000–3010**; use `>=3011` and kill immediately.
- **Never sign up, log in, or create test users** using the user's real email or
  credentials. The user tests auth flows themselves.
- Kill any background process before finishing a task; leave no lingering servers.
- Follow the design rules in `AGENTS.md` for UI changes:
  - reuse `.card`, `.input`, `.th`, `.td`, `.badge`, `.form-*` in `app/globals.css`;
  - every dropdown uses `components/select-menu.tsx` (`SelectMenu`), never a native
    `<select>`;
  - page-level actions live in the detail header top-right; destructive actions use
    the circular `.icon-action icon-action-danger` button with shared confirm dialog;
  - rich hover details use `components/ui/hover-card.tsx`, not hand-rolled tooltips;
  - numeric inputs must allow clearing/retyping without clamping per keystroke;
  - use shared `SelectMenu`, hover cards and existing components rather than new
    ad-hoc implementations.
- No shadcn/ui migration on mobile: current mobile uses custom StyleSheet components
  (`mobile/src/components/ui.tsx`); shadcn/RNR would need NativeWind migration and
  is not a drop-in dependency.
- Mobile theme tokens live in `mobile/src/lib/theme.ts`: lime `#D4F65A`, ink
  `#171717`, light-grey canvas/fields, white cards, black pill actions, lime active
  pill/tab accents. Keep tokens shared rather than adding raw values per screen.

## 7. Gotchas and important conventions

- **Dates:** `lib/when.ts` formats stored values as `dd-MM-yyyy` / `HH:mm`;
  `components/date-field.tsx` + `lib/schedule.ts` handle bounds; mobile
  `mobile/src/lib/format.ts` mirrors the display format.
- **Kits:** kit project lines and `addProjectLine` in `app/pm/actions.ts` must
  early-return and revalidate after the kit branch; the old fallthrough caused
  generic insert failures. `kit_items` needs its own `id` for the audit trigger
  (`0052`).
- **Revalidation:** recursive `revalidateProjectPaths` was fixed in `67217d3`; avoid
  reintroducing recursive revalidation loops.
- **Next.js 16:** check `node_modules/next/dist/docs/` before writing App Router or
  config code. `suppressHydrationWarning` is on `app/layout.tsx` to tolerate
  browser-extension HTML injection.
- **Mobile keyboard:** shared `Screen` handles KAV + ScrollView; login has manual
  focus-aware scroll. For long multi-field forms later, `react-native-keyboard-controller`
  is the next best step but requires a dev build, not Expo Go.
- **Env prefixes:** web needs `NEXT_PUBLIC_*`; mobile needs `EXPO_PUBLIC_*` (not
  `NEXT_PUBLIC_*`). Restart Expo after editing `.env.local`.
- **`DESIGN.md` / `UI_UX_ROUTES.md`:** per `AGENTS.md`, `DESIGN.md` is design source
  of truth and should be updated for new UI patterns — but it is currently deleted
  in the uncommitted working tree; reconcile with user before touching.

## 8. Key files

| Path | Purpose |
| --- | --- |
| `PRODUCT.md`, `README.md` | Product truth, setup, data model, behavior |
| `docs/TECH_MOBILE_BLUEPRINT.md` | All-role mobile and scanning roadmap |
| `docs/superpowers/specs/`, `docs/superpowers/plans/` | Approved feature specs and plans |
| `app/inv/`, `app/pm/`, `app/tech/`, `app/pm-inv/` | Role-area web routes |
| `app/(auth)/login/`, `app/(auth)/reset-password/` | Web auth screens |
| `app/globals.css`, `app/layout.tsx`, `components/ui/*` | Web tokens, shell and UI primitives |
| `lib/types.ts`, `lib/roles.ts` | Hand-written DB types and role helpers |
| `lib/when.ts`, `lib/date-input.ts`, `lib/schedule.ts`, `components/date-field.tsx` | Dates/time and picker |
| `app/pm/actions.ts` | Project gear add/remove, kit branch, revalidation |
| `supabase/migrations/0001…0053` | Schema, RLS, RPCs, indexes |
| `mobile/src/app/login.tsx`, `reset-password.tsx` | Mobile auth |
| `mobile/src/app/(app)/(tabs)/*` | Home, projects, scan, profile tabs |
| `mobile/src/app/(app)/projects/[id].tsx` | Project detail + gear/scan entry |
| `mobile/src/app/(app)/assets/`, `kits/`, `units.tsx`, `cases.tsx` | Read-only inventory screens |
| `mobile/src/lib/theme.ts`, `components/ui.tsx` | Mobile tokens and shared UI |
| `mobile/src/lib/auth.tsx`, `data.ts`, `scan.ts`, `roles.ts`, `network.tsx` | Supabase auth, queries, scan flow, role caps, online state |
| `mobile/app.json` | Expo config (permissions, keyboard resize, splash) |

## 9. Recommended next steps

1. Confirm with the user whether the uncommitted web theme/doc work should be
   finished/committed or discarded by them; do not revert it yourself.
2. Verify/apply pending Supabase migrations through `0053` (and earlier `0050`–`0052`)
   in the deployed Supabase project.
3. Ask the user what they want next; likely candidates from the roadmap:
   shared scan RPCs + scan log, mobile INV/PM write flows, ADMIN role, or web
   scanner polish. Keep mobile online-only unless told otherwise.
4. Latest mobile verification was green after `7f02422` (`npm run typecheck` and
   iOS export). The uncommitted web work was not verified as part of that pass.
5. For any UI work, make changes, run the relevant typecheck/export, then hand
   back to the user for visual review — do not open a browser yourself.

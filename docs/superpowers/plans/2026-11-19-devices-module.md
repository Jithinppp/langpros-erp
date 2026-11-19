# Devices module — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Devices tab that holds numbered receivers and tour guides, batch-created under a catalog model, with printable QR/barcode stickers.

**Architecture:** A `devices` table keyed to the existing `models` catalog. Codes reuse the plan-1 prefix helper and the same per-model counter, so a code never repeats across assets and devices. Pages mirror the assets module but stay independent of it.

**Tech Stack:** Next.js App Router, TypeScript, Supabase Postgres + RLS, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-19-unified-codes-design.md`
**Depends on:** `docs/superpowers/plans/2026-11-19-model-codes.md`

## Global Constraints

- Device code = `generateAssetTag(codePrefix(categories, model.category_id, model.code), n)`, 5-digit padding, uppercase.
- Numbers come from `next_asset_numbers(model_id, count)` — never `asset_tag_seq` (that stays for kits).
- Codes are written once; no renumbering, no delete (retire only).
- Sticker encoders cap at 26 bytes; the prefix is already capped at 20 by `codePrefix`.
- INV role only; devices never appear in asset counts, kits or the audit log.
- The client never formats a code.

## Review Focus

- Adding units under an uncoded model must fail with a readable message and create nothing.
- A batch of 2,000 must produce 2,000 distinct codes, in order, in one action.
- Re-opening the add form must not reuse numbers that were already allocated.
- A device with a serial that duplicates another device must be rejected readably (no raw Postgres text).
- Printing a range must not exceed the label encoder limit or silently truncate the range.

---

### Task 1: Migration — devices table

**Files:**
- Create: `supabase/migrations/0007_devices.sql`

**Interfaces:**
- Produces: `public.devices` with `id, model_id, code, serial_number, location_id, status, notes, created_at, updated_at`; `devices_code_key` unique.

- [ ] **Step 1: Write the migration**

```sql
create table public.devices (
  id uuid primary key default gen_random_uuid(),
  model_id uuid not null references public.models(id) on delete restrict,
  code text unique not null,
  serial_number text,
  location_id uuid references public.locations(id) on delete restrict,
  status public.asset_status not null default 'available',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index devices_model_idx on public.devices (model_id);

alter table public.devices enable row level security;

create policy devices_inv_all on public.devices
  for all using (public.is_inv()) with check (public.is_inv());
```

- [ ] **Step 2: Apply it** — user runs it in the Supabase SQL editor. Verify `select count(*) from public.devices;` returns 0 and `insert` as a non-INV user is rejected.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/0007_devices.sql
git commit -m "feat: devices table for numbered receivers and tour guides"
```

---

### Task 2: Shared sticker renderer

**Files:**
- Create: `lib/sticker.ts`, `components/sticker-page.tsx`
- Modify: `app/inv/assets/[id]/label/page.tsx` (use the shared pieces; output must not change)

**Interfaces:**
- Produces: `qrSvg(text: string): string`, `barcodeSvg(text: string): string` (moved verbatim from the label page), and `<StickerPage code title subtitle serial? org format />` rendering the existing `<html>` document, styles and print CSS.

- [ ] **Step 1: Move, don't rewrite** — cut `qrSvg` and `barcodeSvg` into `lib/sticker.ts` unchanged; cut the `<html>`/`<head>`/`<style>`/sticker body into `components/sticker-page.tsx` with props `{ org, code, title, subtitle, serial, format }`. `format === "qr" | "barcode"` also drives auto-print, as today.

- [ ] **Step 2: Point the asset label page at it** — the page keeps its query and `notFound()`, then renders `<StickerPage org={orgName} code={data.asset_tag} title={displayName} subtitle={data.models?.name ?? null} serial={data.serial_number} format={format} />`.

- [ ] **Step 3: Verify unchanged output** — `npx next build 2>&1 | tail -5` and `npx eslint . 2>&1 | tail -5` clean; `git diff` shows the asset page losing only the moved code.

- [ ] **Step 4: Commit**

```bash
git add lib/sticker.ts components/sticker-page.tsx app/inv/assets/[id]/label/page.tsx
git commit -m "refactor: share the sticker renderer"
```

---

### Task 3: Devices list and nav

**Files:**
- Create: `app/inv/devices/page.tsx`, `lib/queries/devices.ts`
- Modify: `app/inv/nav.tsx` (new item after Kits: `{ href: "/inv/devices", label: "Devices" }` with a simple device icon)

**Interfaces:**
- Produces: `listDevices({ q, modelId, page }): Promise<{ rows, total, page, pageSize }>` selecting `id, code, serial_number, status, notes, models(name, make, categories(name, code)), locations(name)`.

- [ ] **Step 1: Query** — `listDevices` filters `code.ilike` / `serial_number.ilike` for a search term (strip `, % ( )` from the term first, as `app/inv/assets/page.tsx` does), optional `model_id`, orders by `code`, and pages 50 at a time with `.range()`.

- [ ] **Step 2: Page** — table columns: Code, Model (`make + name`), Serial, Location, Status, actions (Open, Label). Search box, model filter dropdown, `Export`-less for now. Header summary: counts per `make + name` for the models in view, e.g. `Bosch LBB08 — 2,000 units`.

- [ ] **Step 3: Nav** — add the Devices item; confirm it highlights on `/inv/devices/*`.

- [ ] **Step 4: Verify** — `npx next build 2>&1 | tail -5`, `npx eslint . 2>&1 | tail -5`.

- [ ] **Step 5: Commit**

```bash
git add app/inv/devices/page.tsx lib/queries/devices.ts app/inv/nav.tsx
git commit -m "feat: devices list"
```

---

### Task 4: Add one or many units

**Files:**
- Create: `app/inv/devices/new/page.tsx`, `app/inv/devices/actions.ts`

**Interfaces:**
- Produces: `createDevices(_prev: DevicesFormState, formData: FormData): Promise<DevicesFormState>` where `DevicesFormState = { error?: string; created?: number; first?: string; last?: string }`.

- [ ] **Step 1: Action behaviour** — read `model_id`, `quantity` (1–5000), `location_id`, `notes`. Load the model with `code` and its `category_id`, plus `categories(id, parent_id, code)`, and compute `codePrefix(...)`; if null return `{ error: "Give this model and its category codes in Catalog." }` before allocating. Call `next_asset_numbers({ p_model: model_id, p_count: quantity })`, map each number through `generateAssetTag(prefix, n)`, insert in chunks of 500, then `revalidatePath("/inv/devices")` and return `{ created, first, last }`.

- [ ] **Step 2: Duplicate serial handling** — devices have no unique serial constraint; do not add one. Only `code` is unique.

- [ ] **Step 3: Page** — form with category → model selects (server-rendered options), quantity (default 1), location, notes; a live hint of the next code (`REC-LBB08-00041`) computed server-side for the selected model; success panel `Added 2,000 units · REC-LBB08-00001 – REC-LBB08-02000` with a link to print the range.

- [ ] **Step 4: Verify** — `npx next build 2>&1 | tail -5`, `npx eslint . 2>&1 | tail -5`, `npm test`.

- [ ] **Step 5: Commit**

```bash
git add app/inv/devices/new app/inv/devices/actions.ts
git commit -m "feat: batch-add devices with catalog codes"
```

---

### Task 5: Device detail, retire, sticker

**Files:**
- Create: `app/inv/devices/[id]/page.tsx`, `app/inv/devices/[id]/label/page.tsx`
- Modify: `app/inv/devices/actions.ts` (`updateDevice`)

**Interfaces:**
- Produces: `updateDevice(_prev: DevicesFormState, formData: FormData)` handling `serial_number`, `location_id`, `status`, `notes` for one device id.

- [ ] **Step 1: Detail page** — shows code (large, mono), model, serial, location, status, created; edit form; Retire/Reinstate button using `ConfirmAction`; Label links for `?format=qr` and `?format=barcode`.

- [ ] **Step 2: Update action** — validate with `lib/validate.ts` helpers, return readable errors, `revalidatePath` on the detail and list pages.

- [ ] **Step 3: Label page** — query the device with `models(name, make)`; `notFound()` when missing; render `<StickerPage org={orgName} code={device.code} title={`${make} ${name}`} subtitle={serial} format={format} />`.

- [ ] **Step 4: Verify** — `npx next build 2>&1 | tail -5`, `npx eslint . 2>&1 | tail -5`.

- [ ] **Step 5: Commit**

```bash
git add app/inv/devices app/inv/devices/actions.ts
git commit -m "feat: device detail, retire and sticker"
```

---

### Task 6: Print a range

**Files:**
- Create: `app/inv/devices/labels/page.tsx`

**Interfaces:**
- Consumes: `qrSvg` / `barcodeSvg` from `lib/sticker.ts`.
- Produces: `/inv/devices/labels?model=<id>&from=<n>&to=<n>&format=qr|barcode`, capped at 500 labels per print with a message when the range is larger.

- [ ] **Step 1: Query** — load the model + prefix, compute the code for each number in `[from, to]`, and select which of those codes exist in `devices` (`.in("code", codes)`); render only existing ones.

- [ ] **Step 2: Page** — a plugin-free A4 sheet: `@page { size: A4; margin: 8mm }`, CSS grid `repeat(2, 1fr)` of ~2×1in cells, each cell `code` + model text + SVG. A `no-print` header with the range and a Print button.

- [ ] **Step 3: Guard** — if `to - from + 1 > 500`, show `Print at most 500 labels at a time` and render nothing.

- [ ] **Step 4: Verify** — `npx next build 2>&1 | tail -5`, `npx eslint . 2>&1 | tail -5`.

- [ ] **Step 5: Commit**

```bash
git add app/inv/devices/labels
git commit -m "feat: printable label sheet for a device range"
```

---

### Task 7: Whole-slice verification

- [ ] **Step 1:** `npx next build` → no type errors.
- [ ] **Step 2:** `npx eslint .` → no output.
- [ ] **Step 3:** `npm test` → all pass.
- [ ] **Step 4:** Report what only the user can check: batch-add 2,000 under a coded model, confirm the printed sticker, confirm the Assets page and its counts are unchanged, confirm a non-INV user cannot open the tab.

# Serialized items by model + collapsed gear list — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a PM add N serialized units of one model in a single step and see them as one collapsible "N × Model" row, while each unit stays an individually-scanned line.

**Architecture:** Two pure helpers do the grouping/aggregation and are unit-tested; the server action reuses the existing per-asset rules by recursion (the same pattern `addProjectLines` already uses); the browse and gear list render from those helpers. No schema change.

**Tech Stack:** Next.js App Router (React Server Components + one small client component), Supabase, vitest, zod.

**Spec:** `docs/superpowers/specs/2026-12-17-serialized-bulk-add-design.md`

## Global Constraints

- Each added unit must remain its own `project_items` line (scan gun works on `asset_id`); never a single count row.
- `addProjectLine`'s per-asset rules (status, kit-family clash, duplicate) stay the single source of truth — the group path reuses them, never reimplements them.
- No schema migration; no new dependency.
- Bulk, numbered units, kits and sub-rented items are unchanged.
- Reuse the existing `.card`, `.th`, `.td`, `.badge`, `.muted`, `.btn-*` classes; no arbitrary new values.

## Review Focus

1. A count larger than the free units must produce a partial add ("X of N added — …"), never a silent over-book. → Task 2 (verified by the action's loop + manual), Task 1 helpers count `available`/`out` correctly.
2. A serialized asset inside a kit (`parent_kit_id` set) must never be bookable via the count. → Task 2 candidates filter `parent_kit_id is null`.
3. A model-less serialized item must stay individually addable and visible, not vanish in grouping. → Task 1 `groupSerializedAssets`/`groupGearLines` singles, Task 4/5 render singles.
4. A sub-rented serialized line must not collapse into an own-stock group. → Task 1 `groupGearLines` (subrent → single).
5. Group remove must refuse while any unit in the group is still out. → Task 3.

---

### Task 1: Grouping/aggregation helpers

**Files:**
- Create: `lib/serialized-grouping.ts`
- Test: `lib/serialized-grouping.test.ts`

**Interfaces:**
- Produces: `groupGearLines`, `groupSerializedAssets` (below), consumed by Tasks 4 and 5.

```ts
export type SerializedLineLike = {
  asset_id: string | null;
  subrent: boolean;
  assets: {
    kind: string;
    model_id: string | null;
    asset_tag: string | null;
    name: string | null;
    models: { name: string | null; make: string | null } | null;
  } | null;
};

export type SerializedGroup<T> = {
  modelId: string;
  label: string;          // assets.models.name ?? assets.name ?? "Unnamed"
  make: string | null;    // assets.models.make ?? null
  lines: T[];             // sorted by asset_tag asc (nulls last)
  out: number;            // lines whose asset_id is in openAssetIds
  back: number;           // lines whose asset_id is in returnedAssetIds
};

export type GearDisplayItem<T> =
  | { kind: "group"; group: SerializedGroup<T> }
  | { kind: "line"; line: T };

export function groupGearLines<T extends SerializedLineLike>(
  lines: T[],
  openAssetIds: ReadonlySet<string>,
  returnedAssetIds: ReadonlySet<string>,
): GearDisplayItem<T>[];

export type SerializedModelRow = {
  modelId: string;
  label: string;
  make: string | null;
  available: number;
};

export type SerializedAssetLike = {
  kind: string;
  model_id: string | null;
  status: string;
  name: string | null;
  models: { name: string | null; make: string | null } | null;
};

export type SerializedBrowseItem<T> =
  | { kind: "model"; row: SerializedModelRow }
  | { kind: "single"; asset: T };

export function groupSerializedAssets<T extends SerializedAssetLike>(
  assets: T[],
): SerializedBrowseItem<T>[];
```

Rules to implement:
- `groupGearLines`: a line groups when `assets.kind === "serialized" && assets.model_id != null && !subrent && asset_id != null`. Walk lines in order; the first line of a model emits its group, later lines of the same model fold in (skipped). Non-groupable lines emit as `line` in place. `out`/`back` counted via the id sets.
- `groupSerializedAssets`: an asset groups when `kind === "serialized" && model_id != null`. `available` = count of `status === "available"`. Emit a `model` item at the first asset of each model; model-less/non-serialized emit as `single` in place.

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from "vitest";
import { groupGearLines, groupSerializedAssets } from "./serialized-grouping";

const line = (id: string, asset_id: string | null, subrent: boolean, kind: string, model_id: string | null, asset_tag: string | null) => ({
  id, asset_id, subrent,
  assets: kind
    ? { kind, model_id, asset_tag, name: kind === "bulk" ? "Cables" : "iDesk", models: { name: kind === "bulk" ? "Cables" : "iDesk", make: "Bosch" } }
    : null,
});

describe("groupGearLines", () => {
  it("folds same-model serialized lines into one tag-sorted group and leaves the rest alone", () => {
    const lines = [
      line("l1", "a1", false, "serialized", "m1", "TAG-102"),
      line("l2", "a2", false, "kit", "m1", "TAG-9"),
      line("l3", "a3", false, "serialized", "m1", "TAG-100"),
      line("l4", "a4", false, "bulk", null, "TAG-1"),
    ];
    const items = groupGearLines(lines, new Set(["a1"]), new Set(["a3"]));
    expect(items).toHaveLength(3);
    expect(items[0].kind).toBe("group");
    if (items[0].kind !== "group") throw new Error("expected a group");
    const g = items[0].group;
    expect(g.modelId).toBe("m1");
    expect(g.label).toBe("iDesk");
    expect(g.lines.map((l) => l.asset_tag)).toEqual(["TAG-100", "TAG-102"]);
    expect(g.out).toBe(1);
    expect(g.back).toBe(1);
    expect(items[1]).toEqual({ kind: "line", line: lines[1] });
    expect(items[2]).toEqual({ kind: "line", line: lines[3] });
  });

  it("keeps subrent and model-less serialized as singles", () => {
    const lines = [
      line("l1", "a1", true, "serialized", "m1", "TAG-1"),
      line("l2", "a2", false, "serialized", null, "TAG-2"),
    ];
    expect(groupGearLines(lines, new Set(), new Set()).map((i) => i.kind)).toEqual(["line", "line"]);
  });
});

describe("groupSerializedAssets", () => {
  it("folds serialized assets into one model row with an available count", () => {
    const assets = [
      { kind: "serialized", model_id: "m1", status: "available", name: "iDesk", models: { name: "iDesk", make: "Bosch" } },
      { kind: "serialized", model_id: "m1", status: "checked_out", name: "iDesk", models: { name: "iDesk", make: "Bosch" } },
      { kind: "serialized", model_id: "m1", status: "available", name: "iDesk", models: { name: "iDesk", make: "Bosch" } },
    ];
    const items = groupSerializedAssets(assets);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ kind: "model", row: { modelId: "m1", label: "iDesk", make: "Bosch", available: 2 } });
  });

  it("keeps model-less serialized and non-serialized as singles", () => {
    const assets = [
      { kind: "serialized", model_id: null, status: "available", name: "One-off", models: null },
      { kind: "bulk", model_id: "m2", status: "available", name: "Cables", models: { name: "Cables", make: null } },
    ];
    expect(groupSerializedAssets(assets).map((i) => i.kind)).toEqual(["single", "single"]);
  });
});
```

- [ ] **Step 2: Run the tests, confirm they fail**

Run: `npx vitest run lib/serialized-grouping.test.ts`
Expected: FAIL — `Cannot find module './serialized-grouping'`.

- [ ] **Step 3: Implement `lib/serialized-grouping.ts`** to the signatures and rules above.

- [ ] **Step 4: Run the tests, confirm they pass**

Run: `npx vitest run lib/serialized-grouping.test.ts`
Expected: PASS (6 tests).

- [ ] **Step 5: Commit**

```bash
git add lib/serialized-grouping.ts lib/serialized-grouping.test.ts
git commit -m "feat(gear): group serialized lines/assets helpers"
```

---

### Task 2: `addProjectLine` accepts `serialized_model_id`

**Files:**
- Modify: `app/pm/actions.ts` (`addProjectLine`, lines ~751–1001)

**Interfaces:**
- Consumes: `addProjectLine` (recursion), `text`, `lineFormSchema`, `firstIssue`.
- Produces: `addProjectLine` now accepts a form field `serialized_model_id` (own-stock only).

- [ ] **Step 1: Extend the field parse and the mutual-exclusion check**

Read `const serializedModelId = text(formData, "serialized_model_id", 36);` and change the "exactly one" check to allow exactly one of `{ assetId, modelId, serializedModelId }` for non-subrent lines. Keep the sub-rent path unchanged.

- [ ] **Step 2: Add the serialized-model branch after project load, before the insert**

Resolve candidates, then loop the existing per-asset path by recursion:

```
candidates = assets(id) where model_id = serializedModelId, kind = 'serialized',
  parent_kit_id is null, status = 'available', order asset_tag asc, id asc,
  limit quantity
if candidates empty → return { error: "No available units of that model." }
added = 0; firstError = null; addedIds = []
for id in candidates:
  fd = new FormData()
  fd.set project_id, asset_id = id, quantity = "1", notes
  result = await addProjectLine(undefined, fd)   // reuses status/clash/duplicate
  if result.error → firstError ??= result.error
  else → added++; addedIds.push(id)
if added == 0 → return { error: firstError ?? "Could not add that model." }
tags = assets(asset_tag) where id in addedIds, order asset_tag asc
range = tags.length ? `${tags[0].asset_tag} … ${tags.at(-1).asset_tag}` : ""
receipt = `${added} gear item${added === 1 ? "" : "s"} added${range ? ` · ${range}` : ""}`
return { receipt, error: added < quantity ? `${added} of ${quantity} added — ${firstError}` : undefined }
```

Add the `shortcut:` comment from the spec (candidate resolve + insert are separate statements; same known race, widened by N).

- [ ] **Step 3: Typecheck and lint**

Run: `npx tsc --noEmit && npx eslint app/pm/actions.ts`
Expected: clean (0 errors).

- [ ] **Step 4: Build**

Run: `npx next build`
Expected: `✓ Compiled successfully`.

- [ ] **Step 5: Commit**

```bash
git add app/pm/actions.ts
git commit -m "feat(gear): add serialized items by model"
```

---

### Task 3: Group remove action

**Files:**
- Modify: `app/pm/actions.ts` (new `removeSerializedGroup`)

**Interfaces:**
- Consumes: `text`, `createServerClient`, `getProfile`, `isPmLike`, `revalidatePath`, `active`.
- Produces: `removeSerializedGroup(formData: FormData): Promise<FormState>`, used by Task 5.

- [ ] **Step 1: Implement `removeSerializedGroup`**

```
profile guard (isPmLike, same as removeProjectLine)
projectId = text(formData, "project_id", 36)
ids = JSON.parse(formData.get("ids") ?? "[]") as string[]
if empty → { error: "Select a group to remove." }
project = projects(status) where id = projectId, single
if !project || !active(project) → { error: "That project is completed or cancelled." }
lines = project_items(id, asset_id) where id in ids, project_id = projectId
assetIds = lines.map(asset_id).filter(Boolean)
open = checkouts(id) where project_id, checked_in_at is null, asset_id in assetIds, limit 1
if open.length → { error: "Check the gear back in before removing." }
delete project_items where id in ids, project_id = projectId
revalidatePath(`/pm/projects/${projectId}`)
return { receipt: `${ids.length} gear item${ids.length === 1 ? "" : "s"} removed` }
```

- [ ] **Step 2: Typecheck and lint**

Run: `npx tsc --noEmit && npx eslint app/pm/actions.ts`
Expected: clean.

- [ ] **Step 3: Commit**

```bash
git add app/pm/actions.ts
git commit -m "feat(gear): remove a serialized group"
```

---

### Task 4: Group serialized items by model in the Add-gear browser

**Files:**
- Modify: `app/pm/projects/[id]/gear.tsx` (browse select + `addRows`/render)

**Interfaces:**
- Consumes: `groupSerializedAssets` (Task 1), `LineForm` (existing).
- Produces: when `kindFilter === "serialized"`, the browse renders grouped model rows instead of `GearAddTable`.

- [ ] **Step 1: Add `model_id` to the asset browse select and `AssetHit` type**

In the `assetBrowse` select add `model_id`; add `model_id: string | null` to `AssetHit`.

- [ ] **Step 2: Build the grouped browse rows**

When `kindFilter === "serialized"`, run `groupSerializedAssets(assetMatches)` and paginate over the resulting items (15 per page, replacing the current asset/model slice). For each `model` item render a row: `label` + `make`, the `available` count as a badge, and a `LineForm` with `hidden={{ serialized_model_id: row.modelId }}`, `fixedQty={false}`, `maxQty={row.available}`. `single` items render as individual serialized rows (unchanged).

- [ ] **Step 3: Render the grouped table in place of `GearAddTable`**

When `kindFilter === "serialized"`, render the grouped table (server-side, reusing `.th`/`.td` classes); otherwise render `GearAddTable` as today.

- [ ] **Step 4: Typecheck and lint**

Run: `npx tsc --noEmit && npx eslint app/pm/projects/\[id\]/gear.tsx`
Expected: clean.

- [ ] **Step 5: Commit**

```bash
git add "app/pm/projects/[id]/gear.tsx"
git commit -m "feat(gear): group serialized items by model in the add browser"
```

---

### Task 5: Collapse serialized lines into one expandable row in the gear list

**Files:**
- Create: `components/gear-line-group.tsx`
- Modify: `app/pm/projects/[id]/gear.tsx` (line select + list render)

**Interfaces:**
- Consumes: `groupGearLines` (Task 1), `removeSerializedGroup` (Task 3), `GearRemoveButton`, `Pagination` (existing).
- Produces: the gear list renders collapsed groups + singles, paginated over display items.

- [ ] **Step 1: Add `model_id` to the line select and `LineRow.assets` type**

In the `project_items` select add `model_id` inside `assets(...)`; add `model_id: string | null` to the `LineRow["assets"]` shape.

- [ ] **Step 2: Build display items and paginate over them**

Compute `openAssetIds` and `returnedAssetIds` from `checkouts` (open = `asset_id` set where `checked_in_at` null; returned = where `checked_in_at` set). Run `groupGearLines(lines, openAssetIds, returnedAssetIds)` and paginate the returned items (10 per page) instead of slicing `lines` directly. Update `linePages`/`visibleLines` to work on display items.

- [ ] **Step 3: Create `components/gear-line-group.tsx`**

A client component that renders one collapsed `<tr>` ("N × label · make", aggregate "X of N out" badge, a remove-group button posting to `removeSerializedGroup` with the group's line ids, and an expand toggle) and, when expanded, one `<tr>` per line reusing the existing single-line cell layout (tag, make, ×1, status badge, per-line `GearRemoveButton`).

- [ ] **Step 4: Render display items in the gear list `<tbody>`**

`line` items render as today; `group` items render via `GearLineGroup`.

- [ ] **Step 5: Typecheck, lint, tests, build**

Run: `npx tsc --noEmit && npx eslint . && npx vitest run && npx next build`
Expected: clean; all tests pass; `✓ Compiled successfully`.

- [ ] **Step 6: Commit**

```bash
git add components/gear-line-group.tsx "app/pm/projects/[id]/gear.tsx"
git commit -m "feat(gear): collapse serialized lines into one expandable row"
```

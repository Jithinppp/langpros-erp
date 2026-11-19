# Model codes & catalog-derived asset tags — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Generate asset tags as `CATEGORY-SUBCATEGORY-MODEL-00001` from the catalog, with a counter per model, without touching existing tags.

**Architecture:** A pure helper builds the prefix from the category ancestry plus the model code; a Postgres function allocates numbers per model (falling back to the existing global sequence for kits). Catalog forms gain a model `code` field and a category edit action. Tag creation is server-side only.

**Tech Stack:** Next.js App Router server actions, TypeScript, Supabase Postgres, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-19-unified-codes-design.md`

## Global Constraints

- Code format: `generateAssetTag(prefix, n)` from `lib/assets.ts`; prefix = ancestor category codes (root first) + model code, joined `-`, uppercased.
- Prefix ≤ 20 characters; whole code ≤ 26 bytes (label encoders).
- Codes are uppercase; uniqueness is case-insensitive.
- Existing `assets.asset_tag` values are never rewritten.
- Kits keep prefix `KIT` and the global `asset_tag_seq`; bulk assets have no tag.
- The client never formats a tag.

## Review Focus

- A model with no code, or an ancestor category with no code, must block tag creation with a readable message — never insert an asset with a partial code.
- Legacy lowercase catalog codes must not produce lowercase tags.
- Two models under different categories may share a model code; within one category they may not.
- Re-importing an exported CSV must not allocate new numbers for rows that already carry a tag.
- A failed insert may leave a gap in numbering, never a duplicate.

---

### Task 1: Prefix helper

**Files:**
- Create: `lib/codes.ts`
- Test: `lib/codes.test.ts`
- Modify: `lib/assets.ts` / `lib/assets.test.ts` only in Task 5, once the last caller of `rootCategoryCode` is gone

**Interfaces:**
- Consumes: nothing.
- Produces: `codePrefix(nodes: CodeNode[], categoryId: string, modelCode: string | null): string | null` and `type CodeNode = { id: string; parent_id: string | null; code: string | null }`.

- [ ] **Step 1: Write the failing test** — `lib/codes.test.ts`

```ts
import { describe, it, expect } from "vitest";
import { codePrefix } from "./codes";

const nodes = [
  { id: "a", parent_id: null, code: "AUD" },
  { id: "m", parent_id: "a", code: "mic" },
  { id: "h", parent_id: "m", code: null },
  { id: "v", parent_id: null, code: "VID" },
  { id: "loop", parent_id: "loop2", code: "X" },
  { id: "loop2", parent_id: "loop", code: "Y" },
];

describe("codePrefix", () => {
  it("joins root-to-parent codes with the model code", () => {
    expect(codePrefix(nodes, "m", "sm58")).toBe("AUD-MIC-SM58");
  });
  it("works when the category is the root", () => {
    expect(codePrefix(nodes, "v", "lbb08")).toBe("VID-LBB08");
  });
  it("returns null when an ancestor on the path has no code", () => {
    expect(codePrefix(nodes, "h", "sm58")).toBe(null);
  });
  it("returns null without a model code", () => {
    expect(codePrefix(nodes, "v", "")).toBe(null);
  });
  it("returns null for an unknown category", () => {
    expect(codePrefix(nodes, "missing", "sm58")).toBe(null);
  });
  it("returns null when the prefix would exceed 20 characters", () => {
    expect(codePrefix(nodes, "m", "abcdefghijklmnop")).toBe(null);
  });
  it("does not loop forever on a parent cycle", () => {
    expect(codePrefix(nodes, "loop", "sm58")).toBe(null);
  });
});
```

- [ ] **Step 2: Run test to verify it fails** — `npx vitest run lib/codes.test.ts` → FAIL, cannot resolve `./codes`.

- [ ] **Step 3: Implement `lib/codes.ts`**

Walk from `categoryId` up via `parent_id`, collecting `code`; return null if any node is missing, any code is empty, or a cycle is hit. Reverse to root-first, push the trimmed uppercased `modelCode`, join with `-`, and return null if the result is longer than 20 characters.

- [ ] **Step 4: Run test to verify it passes** — `npx vitest run lib/codes.test.ts` → 7 passed.

- [ ] **Step 5: Leave `rootCategoryCode` in place for now** — Tasks 3 and 5 keep compiling against it until their own call sites switch; it is deleted in Task 5.

- [ ] **Step 6: Commit**

```bash
git add lib/codes.ts lib/codes.test.ts lib/assets.ts lib/assets.test.ts
git commit -m "feat: build tag prefixes from the catalog path"
```

---

### Task 2: Migration — model codes and per-model numbering

**Files:**
- Create: `supabase/migrations/0006_model_codes.sql`

**Interfaces:**
- Produces: `models.code text`, `models.last_number int not null default 0`, `next_asset_numbers(p_model uuid, p_count int) returns bigint[]`.

- [ ] **Step 1: Write the migration**

```sql
-- Model codes + per-model counters for catalog-derived tags.
alter table public.models add column code text;
alter table public.models add column last_number integer not null default 0;

update public.categories set code = upper(code) where code is not null;

create unique index if not exists categories_code_upper_key
  on public.categories (upper(code)) where code is not null;
create unique index if not exists models_code_upper_key
  on public.models (category_id, upper(code)) where code is not null;

-- Null model = kits, which keep the global sequence.
create or replace function public.next_asset_numbers(p_model uuid, p_count integer)
returns bigint[]
language plpgsql
security definer
set search_path = public
as $$
declare
  start_n bigint;
begin
  if p_count is null or p_count < 1 or p_count > 10000 then
    raise exception 'Count must be between 1 and 10000';
  end if;

  if p_model is null then
    return array(select nextval('asset_tag_seq'::regclass) from generate_series(1, p_count));
  end if;

  update public.models
     set last_number = last_number + p_count
   where id = p_model
  returning last_number into start_n;

  if start_n is null then
    raise exception 'Unknown model %', p_model;
  end if;

  return array(select n from generate_series(start_n - p_count + 1, start_n) n);
end;
$$;

grant execute on function public.next_asset_numbers(uuid, integer) to authenticated;
```

- [ ] **Step 2: Apply it** — the user runs this in the Supabase SQL editor (or `supabase db push`). Verify in the SQL editor: `select next_asset_numbers(null, 3);` returns three numbers, and `select next_asset_numbers('<a model id>', 2);` returns two.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/0006_model_codes.sql
git commit -m "feat: per-model counters for catalog-derived tags"
```

---

### Task 3: New assets use the catalog path

**Files:**
- Modify: `app/inv/assets/actions.ts:87-106` (`tagPrefixFor`), `:170-200` (tag creation in `createAsset`)

**Interfaces:**
- Consumes: `codePrefix` (Task 1), `next_asset_numbers` (Task 2).
- Produces: `tagPrefixFor(supabase, kind, modelId): Promise<string | null>` returning the full prefix, or `"KIT"` for kits.

- [ ] **Step 1: Change the prefix lookup**

`tagPrefixFor` selects `category_id, code` from `models`, loads `categories(id, parent_id, code)`, and returns `codePrefix(categories, model.category_id, model.code)`. It returns `"KIT"` for `kind === "kit"` and `null` when the model is missing or uncoded.

- [ ] **Step 2: Change the allocation**

Replace `supabase.rpc("next_asset_tag")` with `supabase.rpc("next_asset_numbers", { p_model: kind === "kit" ? null : fields.model_id, p_count: 1 })`; the result is a `number[]` — use `data[0]`. Keep the existing error message, and change the prefix error to: `"Pick a model whose category and model have codes (Catalog), or that code is too long."`.

- [ ] **Step 3: Verify** — `npx next build 2>&1 | tail -5` and `npx eslint . 2>&1 | tail -5` → clean.

- [ ] **Step 4: Commit**

```bash
git add app/inv/assets/actions.ts
git commit -m "feat: derive asset tags from category and model codes"
```

---

### Task 4: Catalog — model code and category editing

**Files:**
- Modify: `components/model-fields.tsx` (add `code` input), `app/inv/catalog/actions.ts` (`createCategory`, `createModel`, `updateModel`, new `updateCategory`), `app/inv/catalog/page.tsx` (category edit form, require code)

**Interfaces:**
- Consumes: `codePrefix` (Task 1).
- Produces: `updateCategory(_prev: ModelFormState, formData: FormData): Promise<ModelFormState>`.

- [ ] **Step 1: Add the field**

`ModelFields` gains an `<input name="code" maxLength={10} pattern="[A-Za-z0-9_-]*" required>` labelled `Model code (e.g. LBB08)` with a hint: *Included in every sticker code. Cannot be changed once this model has assets.*

- [ ] **Step 2: Normalise and validate in the actions**

All three write paths uppercase the code (`code.toUpperCase()`), reject anything outside `^[A-Z0-9_-]{2,10}$` with a `ValidationError`, and on Postgres `23505` return `"That code is already used."` (category) or `"That model code is already used in this category."` (model). `createCategory` makes `code` required.

- [ ] **Step 3: Reject an over-long prefix**

After writing the model, compute `codePrefix(categories, category_id, code)`; if null while both codes exist, return `"Category and model codes are too long — the part before the number must be 20 characters or less."` Run this check before insert so nothing is written.

- [ ] **Step 4: Category editing**

`updateCategory` mirrors `updateModel` (name, code, parent_id → rejects setting the category as its own parent). The Categories section of `/inv/catalog` gains an edit button beside delete using the existing `ConfirmAction`/modal patterns, so a legacy category with no code can be given one.

- [ ] **Step 5: Verify** — `npx next build 2>&1 | tail -5`, `npx eslint . 2>&1 | tail -5`, `npm test` → clean.

- [ ] **Step 6: Commit**

```bash
git add components/model-fields.tsx app/inv/catalog
git commit -m "feat: catalog model codes and category editing"
```

---

### Task 5: CSV import follows the same rule

**Files:**
- Modify: `app/inv/assets/import-actions.ts` (`ensureModel`, tag generation), `lib/import.ts` only if a code must be derived

**Interfaces:**
- Consumes: `codePrefix`, `next_asset_numbers` (single row: `p_count: 1`).

- [ ] **Step 1: Derive a model code for auto-created models** — same scheme as categories: letters and digits of the model name, uppercased, first 8 characters, deduped within the category by appending `2`, `3`, …

- [ ] **Step 2: Allocate tags through the model** — replace `rootCategoryCode` + `next_asset_tag` with `codePrefix(categories, category.id, model.code)` + `next_asset_numbers(modelId, 1)`. A row whose model or ancestors lack codes fails that row with `"Give this model a code in Catalog."` Rows that already have a `asset_tag` never allocate.

- [ ] **Step 3: Verify** — `npx next build 2>&1 | tail -5`, `npx eslint . 2>&1 | tail -5`, `npm test` → clean.

- [ ] **Step 4: Commit**

```bash
git add app/inv/assets/import-actions.ts lib/import.ts
git commit -m "feat: CSV import uses catalog-derived tags"
```

---

### Task 6: Whole-slice verification

- [ ] **Step 1:** `npx next build` → compiles with no type errors.
- [ ] **Step 2:** `npx eslint .` → no output.
- [ ] **Step 3:** `npm test` → all files pass (existing 53 + 7 new).
- [ ] **Step 4:** Report to the user what only they can check in the UI: create a model with a code, add an asset, confirm the tag, try adding an asset under an uncoded model and confirm the error message.

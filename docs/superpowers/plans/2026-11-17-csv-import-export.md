# CSV Import / Export (Assets) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Import assets from a flat CSV (auto-creating categories/models/locations, upserting by `asset_tag`) and export every asset back to CSV in the same column order.

**Architecture:** A dependency-free CSV parser/serializer in `lib/csv.ts`, a pure row parser in `lib/import.ts` that validates and normalizes rows, a server action that resolves/creates references and upserts assets, and a `/inv/assets/export` route that streams the CSV. A client `AssetCsv` component on `/inv/assets` drives import and links export/template.

**Tech Stack:** Next.js 16 App Router, TypeScript, Tailwind v4, Vitest, Supabase.

**Spec:** `docs/superpowers/specs/2026-11-17-csv-import-export-design.md`

## Global Constraints

- Columns: `asset_tag, kind, name, category, model, make, serial_number, quantity, min_stock, status, condition, ownership, location, parent_kit, purchase_date, purchase_cost, vendor, invoice_no, case_number, warranty_until, notes`.
- Match on `asset_tag` → update; otherwise insert. Bulk rows always insert and carry no tag.
- Blank tags on serialized/kit rows are generated with the existing `next_asset_tag` RPC + `generateAssetTag`.
- Auto-create missing category/model/location by name; auto-created categories get a derived unique `code` so tag generation works.
- Caps: 2 MB file, 5,000 data rows.
- Reuse `lib/validate.ts` (ValidationError) messaging style; log DB errors via `lib/errors.ts`.
- No new npm dependencies.

## Review Focus

1. A quoted field containing a comma, a newline, or `""` must parse as one value (export must escape the same way).
2. A row with an unknown enum/date/number must fail with `row N: message` and not block the other rows.
3. A blank `asset_tag` on a `serialized` row with an uncoded category must still produce a tag (derived category code), not an error.
4. Importing a file exported by the app unchanged must update existing rows without duplicating them.
5. `parent_kit` naming a non-kit or missing tag must fail that row, not link a bad parent.

---

### Task 1: CSV Parser / Serializer (`lib/csv.ts`)

**Files:**
- Create: `lib/csv.ts`
- Test: `lib/csv.test.ts`

**Interfaces:**
- Produces:
  - `parseCsv(input: string): string[][]` — RFC-4180-ish: quoted fields, `""` escapes, commas and newlines inside quotes, CRLF/LF. Drops a trailing empty line.
  - `toCsv(rows: string[][]): string` — escapes `,` `"` and newlines, joins with `\r\n`, trailing newline.
  - `CSV_COLUMNS: readonly string[]` — the column order from Global Constraints.

- [ ] **Step 1: Write the failing tests in `lib/csv.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { parseCsv, toCsv, CSV_COLUMNS } from "./csv";

describe("parseCsv", () => {
  it("parses simple rows and strips a trailing blank line", () => {
    expect(parseCsv("a,b\n1,2\n")).toEqual([["a", "b"], ["1", "2"]]);
  });
  it("keeps commas, newlines and escaped quotes inside quoted fields", () => {
    expect(parseCsv('x,"a,b","line1\nline2","he said ""hi"""'))
      .toEqual([["x", "a,b", "line1\nline2", 'he said "hi"']]);
  });
});

describe("toCsv", () => {
  it("escapes separators and round-trips through parseCsv", () => {
    const rows = [["x", 'a,b', 'he said "hi"', "line1\nline2"]];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });
  it("exposes the documented column order", () => {
    expect(CSV_COLUMNS[0]).toBe("asset_tag");
    expect(CSV_COLUMNS).toContain("parent_kit");
  });
});
```

- [ ] **Step 2: Run to confirm failure**

Run: `npx vitest run lib/csv.test.ts`
Expected: FAIL (`Cannot find module './csv'`)

- [ ] **Step 3: Implement `lib/csv.ts`**

Implement a character scanner for `parseCsv` (in-quote flag, `""` → `"`), `toCsv` (wrap a field when it contains `,` `"` `\n` or `\r`, double quotes), and export `CSV_COLUMNS` exactly as listed above.

- [ ] **Step 4: Run to confirm pass**

Run: `npx vitest run lib/csv.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/csv.ts lib/csv.test.ts
git commit -m "feat: add dependency-free CSV parser and serializer"
```

---

### Task 2: Import Row Parser (`lib/import.ts`)

**Files:**
- Create: `lib/import.ts`
- Test: `lib/import.test.ts`

**Interfaces:**
- Consumes: `parseCsv`, `CSV_COLUMNS` from `lib/csv.ts`; enums from `lib/types.ts`.
- Produces:
  - `type AssetImportRow = { row: number; asset_tag: string; kind: AssetKind; name: string; category: string; model: string; make: string; serial_number: string; quantity: number; min_stock: number; status: AssetStatus; condition: Condition; ownership: Ownership; location: string; parent_kit: string; purchase_date: string; purchase_cost: number | null; vendor: string; invoice_no: string; case_number: string; warranty_until: string; notes: string }`
  - `parseAssetCsv(text: string): { rows: AssetImportRow[]; errors: string[] }`
  - `MAX_ROWS = 5000`

- [ ] **Step 1: Write the failing tests in `lib/import.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { parseAssetCsv } from "./import";

const header = "asset_tag,kind,name,category,model,make,serial_number,quantity,min_stock,status,condition,ownership,location,parent_kit,purchase_date,purchase_cost,vendor,invoice_no,case_number,warranty_until,notes";

it("parses a good serialized row with defaults", () => {
  const csv = `${header}\nAUD-00001,serialized,Mic 1,Audio,ULXD2,Shure,SN1,,,available,,,,Cabin 2,,,,,,,\n`;
  const { rows, errors } = parseAssetCsv(csv);
  expect(errors).toEqual([]);
  expect(rows[0]).toMatchObject({ row: 2, asset_tag: "AUD-00001", kind: "serialized", quantity: 1, min_stock: 0, condition: "good", ownership: "owned" });
});

it("reports a bad enum on one row but keeps the valid rows", () => {
  const csv = `${header}\nA1,serialized,Ok,Audio,M,,S1,,,,,,,,,,,,,\nA2,serialized,Bad,Audio,M,,S2,,,,bogus,,,,,,,,\n`;
  const { rows, errors } = parseAssetCsv(csv);
  expect(rows).toHaveLength(1);
  expect(errors[0]).toMatch(/^row 3:/);
});

it("rejects bad dates and numbers", () => {
  const csv = `${header}\nA1,serialized,Ok,Audio,M,,S1,,,,,2024-13-40,,no,,,,,\n`;
  const { errors } = parseAssetCsv(csv);
  expect(errors.some((e) => /date/i.test(e))).toBe(true);
});

it("parses a bulk row", () => {
  const csv = `${header}\n,bulk,Cables,Audio,XLR,Neutrik,,25,5,,,,,Cabin 2,,,,,,,,\n`;
  const { rows } = parseAssetCsv(csv);
  expect(rows[0]).toMatchObject({ kind: "bulk", quantity: 25, min_stock: 5, asset_tag: "" });
});
```

- [ ] **Step 2: Run to confirm failure**

Run: `npx vitest run lib/import.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement `parseAssetCsv`**

Map headers by lowercasing and replacing spaces with `_`. Ignore unknown columns. Blank `kind` → `serialized`; blank `status`/`condition`/`ownership` → defaults; non-blank unknown enum → `row N: <Field> must be one of …` and skip the row. Validate `YYYY-MM-DD` dates and finite numbers; invalid → `row N: <message>`, skip the row. `quantity`/`min_stock` default to `1`/`0` for non-bulk; force `1`/`0` for non-bulk. Trim all strings. Row number is the 1-based line in the source (header is line 1).

- [ ] **Step 4: Run to confirm pass**

Run: `npx vitest run lib/import.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/import.ts lib/import.test.ts
git commit -m "feat: parse and validate asset import CSV rows"
```

---

### Task 3: Import Action + UI

**Files:**
- Create: `app/inv/assets/import-actions.ts`
- Create: `components/asset-csv.tsx`
- Modify: `app/inv/assets/page.tsx` (header actions)

**Interfaces:**
- Consumes: `parseAssetCsv`, `AssetImportRow` from `lib/import.ts`; `parseCsv`/`toCsv`; `next_asset_tag`, `generateAssetTag`, `tagPrefixFor` (move `tagPrefixFor` to `lib/assets.ts` if importing it across server modules is awkward); `createServerClient`.
- Produces:
  - `type ImportResult = { created: number; updated: number; failed: number; errors: string[] }`
  - `importAssets(_prev: ImportResult | undefined, formData: FormData): Promise<ImportResult>` — reads `formData.get("file")` (`File`), enforces 2 MB / 5,000 rows.
  - `<AssetCsv />` client component rendering **Import CSV**, **Export CSV**, **Template** and the result panel.

- [ ] **Step 1: Implement `importAssets`**

Flow per row:
1. Resolve category by name (case-insensitive) from a cache of all categories; create when missing with a derived unique `code` (`name` uppercase alphanumerics, first 3, then `A`,`B`… or numeric suffix on collision). Reuse `rootCategoryCode` semantics for tag prefixes.
2. Resolve/create model by `(category_id, name)` case-insensitively; set `make` on create.
3. Resolve/create location by name.
4. Resolve `parent_kit` by `asset_tag`; require kind `kit`, else `row N: parent kit ... not found` (or not a kit) and skip.
5. Tag: if `kind === bulk`, null; else use the row's non-blank tag, otherwise `generateAssetTag(rootCode, await next_asset_tag())`.
6. Upsert: when a non-bulk row has a tag that already exists, `update` that row; otherwise `insert`. Bulk always inserts.
7. Catch DB errors per row (e.g. unique serial) and record `row N: message`; do not abort the run.

Return `{ created, updated, failed, errors }`.

- [ ] **Step 2: Implement `components/asset-csv.tsx`**

Client component:
- hidden `<input type="file" accept=".csv,text/csv">`; an **Import CSV** button opens it; on change submit a `useActionState(importAssets)` form with the file.
- result panel: "X created, Y updated, Z failed" and a scrollable error list; when errors exist, offer **Download errors CSV** built client-side with `toCsv([["row","error"], ...])` and a Blob download (no new deps).
- **Export CSV** links to `/inv/assets/export`; **Template** links to `/inv/assets/export?template=1`.

Style with existing `btn-primary` / `btn-ghost`, `.card`, `.muted`, matching the page header.

- [ ] **Step 3: Mount in `app/inv/assets/page.tsx`**

Add `<AssetCsv />` beside the **New asset** button in the header actions.

- [ ] **Step 4: Verify**

Run: `npx tsc --noEmit && npx eslint . && npm test`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add app/inv/assets/import-actions.ts components/asset-csv.tsx app/inv/assets/page.tsx
git commit -m "feat: import assets from CSV"
```

---

### Task 4: Export Route

**Files:**
- Create: `app/inv/assets/export/route.ts`

**Interfaces:**
- Consumes: `toCsv`, `CSV_COLUMNS`; `createServerClient`.
- Produces: `GET /inv/assets/export` → `text/csv` attachment; `?template=1` → header row only.

- [ ] **Step 1: Implement the route**

Query assets with `models(name, make)`, `locations(name)`, and `parent:assets!parent_kit_id(asset_tag)`. Emit one row per asset in `CSV_COLUMNS` order; `category` is the model's category root/name and `model` the model name, `parent_kit` the parent tag. Return:

```ts
new Response(toCsv([CSV_COLUMNS, ...rows]), {
  headers: {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="assets-${new Date().toISOString().slice(0,10)}.csv"`,
  },
});
```

- [ ] **Step 2: Verify round-trip**

Run: `npx tsc --noEmit && npx eslint . && npm test`
Expected: all pass. Then manually note that exported headers exactly equal `CSV_COLUMNS` (the import parser ignores nothing it needs).

- [ ] **Step 3: Commit**

```bash
git add app/inv/assets/export/route.ts
git commit -m "feat: export assets to CSV"
```

---

## Self-Review

- Spec coverage: import (Tasks 2–3), auto-create refs (Task 3), tag generation (Task 3), export + template (Task 4), caps (Tasks 2–3), error report (Task 3). All covered.
- Types: `AssetImportRow`, `ImportResult`, `CSV_COLUMNS` used consistently.
- Review Focus: quoted fields (Task 1), per-row errors (Task 2), derived category code for blank tags (Task 3), round-trip (Tasks 3–4), invalid parent kit (Task 3).

# Asset Labels (QR + Code 128 Barcode) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a switchable QR + Code-128 barcode sticker preview and dedicated label print view on serialized/kit asset pages, plus instant jump-on-exact-tag scan in `/inv/assets`.

**Architecture:** A pure, zero-dependency TypeScript encoder module (`lib/labels.ts`) produces SVG geometry for both Code-128B 1D barcodes and QR Code (Version 1–2, level M) 2D matrices from an `asset_tag`. A client `AssetLabel` card (`components/asset-label.tsx`) on `/inv/assets/[id]` previews the sticker with a `QR | Barcode` toggle and opens `/inv/assets/[id]/label?format=qr|barcode`, a chrome-free print route with `@page { margin: 0 }` that triggers `window.print()`. Finally, `/inv/assets` redirects directly to `/inv/assets/[id]` when `?q=` matches a single asset's `asset_tag` case-insensitively.

**Tech Stack:** Next.js 16 App Router, TypeScript, Tailwind CSS v4, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-15-asset-labels-design.md`

## Global Constraints

- Zero new npm dependencies; render crisp vector `<svg>` for both QR and Code 128B.
- Encode only the plain `asset_tag` (`AUD-00012`, `KIT-00007`), never a hardcoded domain URL.
- Bulk assets (`kind = 'bulk'`) do not render a label card (`asset_tag` is null).
- White-label organisation name comes from `orgName` (`lib/org.ts`).

## Review Focus

1. Empty or whitespace-only `asset_tag` passed to `encodeCode128` or `encodeQrMatrix` must throw a clear error rather than producing an unreadable symbol.
2. Characters outside printable ASCII (32–126) in `encodeCode128` must be rejected cleanly.
3. Asset tags longer than 14 characters (e.g. `SUBCATEGORY-00012`, up to 26 chars) must automatically step up from QR Version 1 (21×21) to Version 2 (25×25) without overflowing.
4. Case-insensitive scanner input (`aud-00012` vs `AUD-00012`) in `/inv/assets?q=` must still jump directly to `/inv/assets/[id]`.
5. Opening `/inv/assets/[id]/label` for a `bulk` asset (no `asset_tag`) must return 404 (`notFound()`).

---

### Task 1: Pure Code-128B and QR Matrix Encoders (`lib/labels.ts`)

**Files:**
- Create: `lib/labels.ts`
- Test: `lib/labels.test.ts`

**Interfaces:**
- Produces:
  - `encodeCode128(text: string): string` — returns a binary bar/space string (`"1"` = bar, `"0"` = space) including Start B (104), data symbols, modulo-103 checksum, and 13-module Stop pattern.
  - `encodeQrMatrix(text: string): boolean[][]` — returns a square 2D boolean matrix (`true` = dark module) for QR Version 1-M (21×21, ≤14 bytes) or Version 2-M (25×25, 15–26 bytes), byte mode, mask 0.

- [ ] **Step 1: Write the failing tests in `lib/labels.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { encodeCode128, encodeQrMatrix } from "./labels";

describe("encodeCode128", () => {
  it("encodes AUD-00012 with Start B, payload, checksum, and 13-module Stop", () => {
    const bits = encodeCode128("AUD-00012");
    // Start B (11) + 9 chars * 11 (99) + checksum (11) + Stop (13) = 134 modules
    expect(bits).toHaveLength(134);
    expect(bits.startsWith("11010010000")).toBe(true); // Start B (104)
    expect(bits.endsWith("1100011101011")).toBe(true); // Stop
  });

  it("throws on empty or non-ASCII input", () => {
    expect(() => encodeCode128("   ")).toThrow();
    expect(() => encodeCode128("AUD-00012\n")).toThrow();
  });
});

describe("encodeQrMatrix", () => {
  it("builds a 21x21 Version 1 matrix for standard asset tags", () => {
    const m = encodeQrMatrix("AUD-00012");
    expect(m).toHaveLength(21);
    expect(m[0]).toHaveLength(21);
    // Top-left 7x7 finder pattern corners are dark
    expect(m[0][0]).toBe(true);
    expect(m[0][6]).toBe(true);
    expect(m[6][0]).toBe(true);
    expect(m[6][6]).toBe(true);
    expect(m[3][3]).toBe(true);
  });

  it("steps up to a 25x25 Version 2 matrix for tags between 15 and 26 bytes", () => {
    const m = encodeQrMatrix("WIRELESS-MIC-00012");
    expect(m).toHaveLength(25);
    expect(m[0]).toHaveLength(25);
  });

  it("throws on empty or overly long input", () => {
    expect(() => encodeQrMatrix("")).toThrow();
    expect(() => encodeQrMatrix("A".repeat(30))).toThrow();
  });
});
```

- [ ] **Step 2: Run Vitest to confirm failure**

Run: `npx vitest run lib/labels.test.ts`
Expected: FAIL (`Cannot find module './labels'`)

- [ ] **Step 3: Implement `encodeCode128` and `encodeQrMatrix` in `lib/labels.ts`**

Implement Code-128B table (values 0..105 + Stop) and QR byte-mode encoder for Version 1-M (21×21, 16 data / 10 EC codewords) and Version 2-M (25×25, 28 data / 16 EC codewords, alignment pattern at (18,18)).

- [ ] **Step 4: Run Vitest to confirm pass**

Run: `npx vitest run lib/labels.test.ts`
Expected: PASS (5 passed)

---

### Task 2: Sticker Component & Dedicated Print Route

**Files:**
- Create: `components/asset-label.tsx`
- Create: `app/inv/assets/[id]/label/page.tsx`
- Modify: `app/inv/assets/[id]/page.tsx`

**Interfaces:**
- Consumes: `encodeCode128`, `encodeQrMatrix` from `@/lib/labels`; `orgName` from `@/lib/org`.
- Produces:
  - `<AssetLabel assetTag={string} name={string | null} modelName={string | null} serialNumber={string | null} org={string} assetId={string} />` in `components/asset-label.tsx`.
  - Print route `/inv/assets/[id]/label?format=qr|barcode` in `app/inv/assets/[id]/label/page.tsx`.

- [ ] **Step 1: Create `components/asset-label.tsx`**

Renders the **Label** card on the asset detail page with:
- `QR` / `Barcode` pill toggle (`useState<"qr" | "barcode">("qr")`)
- Live SVG sticker preview showing `org`, `assetTag`, `name ?? modelName`, and `serialNumber`
- **Print label** link opening `/inv/assets/${assetId}/label?format=${format}` in a new tab (or triggering print when `autoPrint` is set).

- [ ] **Step 2: Create `app/inv/assets/[id]/label/page.tsx` and `app/globals.css` print rules**

- Server page loads the asset + model name; calls `notFound()` if `!asset || !asset.asset_tag`.
- Renders the sticker centered on screen with a **Print** button and an auto-print script (`window.print()`), while `@media print` hides page chrome (`aside`, `header`, `.no-print`) and prints only the sticker with `@page { margin: 0 }`.

- [ ] **Step 3: Mount `<AssetLabel>` on `/inv/assets/[id]/page.tsx`**

Render `<AssetLabel>` for `a.asset_tag != null` (serialized assets and kits).

---

### Task 3: Scanner-Gun Exact-Tag Redirect on `/inv/assets`

**Files:**
- Modify: `app/inv/assets/page.tsx`

**Interfaces:**
- When `cleanQ` is non-empty and matches an asset's `asset_tag` case-insensitively (`row.asset_tag?.toLowerCase() === cleanQ.toLowerCase()`), call `redirect(\`/inv/assets/${hit.id}\`)` so a scanner gun typing `AUD-00012` + Enter opens the asset directly.

- [ ] **Step 1: Add exact `asset_tag` redirect in `app/inv/assets/page.tsx`**
- [ ] **Step 2: Run typecheck, lint, tests, and build**

Run: `npx tsc --noEmit && npx eslint . && npm test && npx next build`
Expected: All pass with 0 errors.

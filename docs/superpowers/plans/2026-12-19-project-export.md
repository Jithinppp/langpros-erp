# Project Export Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Download a project's details and full equipment list as a client-clean PDF or XLSX from the project page.

**Architecture:** One pure module shapes the export (`lib/project-export.ts`), one server loader queries it (`lib/project-export-data.ts`), two renderers turn the same `ProjectExportData` into a PDF (`pdfmake`) or XLSX (`exceljs`), and one route streams either behind the PM role gate.

**Tech Stack:** Next.js App Router route handler, Supabase server client, TypeScript, `pdfmake@^0.3.16` (bundles Roboto), `exceljs@^4.4.0`, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-19-project-export-design.md`

## Global Constraints

- Route gate is `isPmLike(profile?.role)` (PM or PM-INV); otherwise 403. The same handler is re-exported under `/pm-inv/projects/[id]/export/[format]`.
- Format segment is only `pdf` or `xls`; anything else 404. Missing project 404.
- Filename is `<job_id>[-<event-slug>].<pdf|xlsx>`; response has `Content-Disposition: attachment` and `Cache-Control: no-store`.
- No prices, rates, replacement costs, purchase data, scan history or `project_items.notes` in the files.
- Equipment types and order: Kit, Serialized, Bulk, Numbered, Sub-rent; within a type by `item`, then `tag`.
- PDF is A4 portrait, 48 pt margins, Roboto; colours ink `#1D1D1F`, muted `#686B82`, rule `#ECECF2`; no brand blue, no zebra striping.
- Serialized gear of one model folds into one row with tags sorted lexicographically and comma-joined.
- Blank values are omitted from details (never print `null`, `undefined`, or an empty cell in the details block).
- Do not touch the user's uncommitted files (`todo.md`, `components/line-form.tsx`); `git add` only the files named in each commit step.
- No browser tests, no dev server on ports 3000–3010; the user verifies the UI.
- Vitest has no path-alias config: test and library imports use relative paths (`./when`, `./project-export`).
- No new pattern outside existing `app/globals.css` classes (`.btn-ghost`).

## Review Focus

- Missing project fields (null venue, no event name, no PM, no crew, null load-out) must not leak `null`/`undefined` or empty labels into either file.
- A serialized asset with no model (`model_id` null) must stay its own row, never be dropped and never be grouped under another model.
- Sub-rent lines must never fold into a Serialized group and must keep their supplier as Vendor even when the line points at a serialized asset.
- A project with zero equipment must still produce valid PDF and XLSX files (note row in PDF, header-only/note in XLSX).
- Quantities come from the project line, never hardcoded to 1 for bulk, numbered, kit or sub-rent.

---

### Task 1: Pure export shaping

**Files:**
- Create: `lib/project-export.ts`
- Test: `lib/project-export.test.ts`

**Interfaces:**
- Consumes: `formatWhen` from `./when`.
- Produces:
  ```ts
  export type ExportLine = {
    quantity: number;
    subrent: boolean;
    asset_id: string | null;
    model_id: string | null;
    assets: {
      asset_tag: string | null;
      name: string | null;
      kind: string;
      model_id: string | null;
      models: { name: string | null; make: string | null } | null;
    } | null;
    models: { name: string | null; make: string | null } | null;
    suppliers: { name: string | null } | null;
  };
  export type EquipmentRow = {
    type: "Kit" | "Serialized" | "Bulk" | "Numbered" | "Sub-rent";
    item: string;
    tag: string;
    qty: number;
    vendor: string;
  };
  export type ExportDetail = { label: string; value: string; wide?: boolean };
  export type ExportProject = {
    job_id: string;
    status: string;
    event_name: string | null;
    event_start_date: string | null;
    event_end_date: string | null;
    load_in_date: string | null;
    load_out_date: string | null;
    hall_name: string | null;
    address: string | null;
    city: string | null;
    notes: string | null;
    clients: { name: string | null } | null;
    project_types: { name: string | null } | null;
    venues: { name: string | null } | null;
  };
  export type ProjectExportData = {
    jobId: string;
    eventName: string | null;
    status: string;
    generatedOn: string;
    details: ExportDetail[];
    equipment: EquipmentRow[];
  };
  export function buildProjectDetails(project: ExportProject, pmName: string | null, crew: string[]): ExportDetail[];
  export function buildEquipmentRows(lines: ExportLine[]): EquipmentRow[];
  export function exportFilename(jobId: string, eventName: string | null, ext: "pdf" | "xlsx"): string;
  ```

- [ ] **Step 1: Write the failing test**

`lib/project-export.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  buildEquipmentRows,
  buildProjectDetails,
  exportFilename,
  type ExportLine,
  type ExportProject,
} from "./project-export";

const project: ExportProject = {
  job_id: "PRJ-2026-00042",
  status: "on_site",
  event_name: "Annual Show",
  event_start_date: "2026-12-20T18:00",
  event_end_date: "2026-12-21T23:00",
  load_in_date: "2026-12-19T08:00",
  load_out_date: null,
  hall_name: "Hall A",
  address: "12 MG Road",
  city: "Kochi",
  notes: "Dock access from rear",
  clients: { name: "Acme" },
  project_types: { name: "AV" },
  venues: { name: "Grand" },
};

const serialized = (id: string, tag: string, modelId: string | null, name = "iDesk"): ExportLine => ({
  quantity: 1,
  subrent: false,
  asset_id: id,
  model_id: null,
  assets: {
    asset_tag: tag,
    name,
    kind: "serialized",
    model_id: modelId,
    models: modelId ? { name, make: "Bosch" } : null,
  },
  models: modelId ? { name, make: "Bosch" } : null,
  suppliers: null,
});

describe("buildProjectDetails", () => {
  it("lists filled details in order and marks wide fields", () => {
    const details = buildProjectDetails(project, "Meera", ["Asha", "Ravi"]);
    expect(details.map((d) => d.label)).toEqual([
      "Client",
      "Project type",
      "Event",
      "Status",
      "Show times",
      "Load-in",
      "Venue",
      "Hall",
      "PM in charge",
      "Address",
      "Crew",
      "Notes",
    ]);
    expect(details.find((d) => d.label === "Show times")?.value).toBe(
      "20/12/2026 18:00 – 21/12/2026 23:00",
    );
    expect(details.find((d) => d.label === "Status")?.value).toBe("on site");
    expect(details.find((d) => d.label === "Address")).toEqual({
      label: "Address",
      value: "12 MG Road, Kochi",
      wide: true,
    });
    expect(details.find((d) => d.label === "Crew")).toEqual({
      label: "Crew",
      value: "Asha, Ravi",
      wide: true,
    });
  });

  it("omits empty fields and never prints null or undefined", () => {
    const empty: ExportProject = {
      ...project,
      event_name: null,
      event_start_date: null,
      event_end_date: null,
      load_in_date: null,
      hall_name: null,
      address: null,
      city: null,
      notes: null,
      clients: null,
      project_types: null,
      venues: null,
    };
    const details = buildProjectDetails(empty, null, []);
    expect(details.map((d) => d.label)).toEqual(["Status"]);
    for (const d of details) {
      expect(d.value).not.toMatch(/null|undefined/);
      expect(d.value.length).toBeGreaterThan(0);
    }
  });

  it("formats a single show date when the other is missing", () => {
    const oneDate = { ...project, event_end_date: null };
    const showTimes = buildProjectDetails(oneDate, null, []).find(
      (d) => d.label === "Show times",
    );
    expect(showTimes?.value).toBe("20/12/2026 18:00");
  });
});

describe("buildEquipmentRows", () => {
  it("groups same-model serialized lines sorted by tag and keeps every other line", () => {
    const lines: ExportLine[] = [
      serialized("a1", "TAG-102", "m1"),
      {
        quantity: 1,
        subrent: false,
        asset_id: "k1",
        model_id: null,
        assets: { asset_tag: "KIT-1", name: "Audio Kit", kind: "kit", model_id: null, models: null },
        models: null,
        suppliers: null,
      },
      {
        quantity: 25,
        subrent: false,
        asset_id: "b1",
        model_id: null,
        assets: { asset_tag: "BULK-9", name: "XLR Cables", kind: "bulk", model_id: null, models: null },
        models: null,
        suppliers: null,
      },
      {
        quantity: 4,
        subrent: false,
        asset_id: null,
        model_id: "m9",
        assets: null,
        models: { name: "SM58", make: "Shure" },
        suppliers: null,
      },
      {
        quantity: 2,
        subrent: true,
        asset_id: "s1",
        model_id: null,
        assets: { asset_tag: "TAG-555", name: "EW", kind: "serialized", model_id: "m5", models: { name: "EW", make: "Sennheiser" } },
        models: { name: "EW", make: "Sennheiser" },
        suppliers: { name: "RentCo" },
      },
      serialized("a2", "TAG-100", "m1"),
      serialized("a3", "TAG-7", null, "Mystery Box"),
    ];
    expect(buildEquipmentRows(lines)).toEqual([
      { type: "Kit", item: "Audio Kit", tag: "KIT-1", qty: 1, vendor: "" },
      { type: "Serialized", item: "Bosch iDesk", tag: "TAG-100, TAG-102", qty: 2, vendor: "" },
      { type: "Serialized", item: "Mystery Box", tag: "TAG-7", qty: 1, vendor: "" },
      { type: "Bulk", item: "XLR Cables", tag: "BULK-9", qty: 25, vendor: "" },
      { type: "Numbered", item: "Shure SM58", tag: "", qty: 4, vendor: "" },
      { type: "Sub-rent", item: "Sennheiser EW", tag: "", qty: 2, vendor: "RentCo" },
    ]);
  });

  it("returns an empty list for an empty project", () => {
    expect(buildEquipmentRows([])).toEqual([]);
  });
});

describe("exportFilename", () => {
  it("slugs the event name after the job id", () => {
    expect(
      exportFilename("PRJ-2026-00042", "Acme & Co. / Annual Show", "pdf"),
    ).toBe("PRJ-2026-00042-acme-co-annual-show.pdf");
  });

  it("falls back to the job id and sanitises it", () => {
    expect(exportFilename("PRJ-2026-00042", null, "xlsx")).toBe("PRJ-2026-00042.xlsx");
    expect(exportFilename("PRJ 1/2", "!!!", "pdf")).toBe("PRJ-1-2.pdf");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/project-export.test.ts`
Expected: FAIL — cannot resolve `./project-export`.

- [ ] **Step 3: Implement `lib/project-export.ts`**

Rules the tests pin:

- `buildProjectDetails`: emit only non-empty values in this order, labels exactly as tested: Client, Project type, Event, Status (`project.status.replace("_", " ")`), Show times, Load-in, Load-out, Venue, Hall, PM in charge, then Address (`[address, city].filter(Boolean).join(", ")`), Crew (`crew.filter(Boolean).join(", ")`), Notes, the last three with `wide: true`.
- Show times: format each present date with `formatWhen`; if both exist, `${start} – ${end}` (en dash); if one exists, that one.
- `buildEquipmentRows`: classify each line — `subrent` first → type `Sub-rent`, item `[make, name].filter(Boolean).join(" ")`, vendor `suppliers?.name ?? ""`, empty tag. Otherwise `assets` present:
  - `kind === "serialized"` with `asset_id` and `assets.model_id` → fold into one `Serialized` row per `assets.model_id`, item from `assets.models` make+name falling back to `assets.name`, `qty` = line count, tags sorted lexicographically and joined `", "`.
  - other serialized (no model or no asset id) → own `Serialized` row, item = asset name fallback model make+name, tag = `asset_tag ?? ""`, qty = `line.quantity`.
  - `kit` → `Kit`, item = asset name fallback model name, tag, qty = `line.quantity`.
  - any other asset kind (bulk) → `Bulk`, item = asset name fallback model name, tag, qty = `line.quantity`.
  - no asset and `model_id` present → `Numbered`, item = model make+name, empty tag, qty = `line.quantity`.
  - Item text uses `[make, name].filter(Boolean).join(" ")` and falls back to `"Item"` only if everything is null.
  - Never emit `null`/`undefined` in any string field.
- Sort by type order `Kit, Serialized, Bulk, Numbered, Sub-rent`, then `item`, then `tag` (plain string comparison is fine).
- `exportFilename`: sanitise `jobId` by replacing runs of `[^A-Za-z0-9._-]` with `-`; slug the event via lowercase, runs of `[^a-z0-9]+` → `-`, trim leading/trailing `-`, slice to 40 chars, trim trailing `-` again; join non-empty parts with `-`; append `.${ext}`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run lib/project-export.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/project-export.ts lib/project-export.test.ts
git commit -m "feat: shape project export data for PDF and Excel"
```

---

### Task 2: Dependencies, config and PDF renderer

**Files:**
- Modify: `package.json`, `package-lock.json`
- Modify: `next.config.ts`
- Create: `lib/pdfmake-fonts.d.ts`
- Create: `lib/project-export-pdf.ts`
- Test: `lib/project-export-pdf.test.ts`

**Interfaces:**
- Consumes: `ProjectExportData` from `./project-export`.
- Produces: `export async function renderProjectPdf(data: ProjectExportData): Promise<Buffer>`.

- [ ] **Step 1: Install dependencies**

Run:
```bash
npm install pdfmake@^0.3.16 exceljs@^4.4.0
npm install -D @types/pdfmake@^0.3.6
```

- [ ] **Step 2: Externalise the server packages**

In `next.config.ts`, add `serverExternalPackages: ["pdfmake", "exceljs"],` next to `images`. pdfmake's bundled font paths resolve through `__dirname`, so it must stay a real runtime require.

- [ ] **Step 3: Declare the untyped font module**

`lib/pdfmake-fonts.d.ts`:

```ts
declare module "pdfmake/fonts/Roboto" {
  const fonts: {
    Roboto: { normal: string; bold: string; italics: string; bolditalics: string };
  };
  export default fonts;
}
```

- [ ] **Step 4: Write the failing test**

`lib/project-export-pdf.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { renderProjectPdf } from "./project-export-pdf";
import type { ProjectExportData } from "./project-export";

const data: ProjectExportData = {
  jobId: "PRJ-2026-00042",
  eventName: "Annual Show",
  status: "on_site",
  generatedOn: "19/12/2026",
  details: [
    { label: "Client", value: "Acme" },
    { label: "Show times", value: "20/12/2026 18:00 – 21/12/2026 23:00" },
    { label: "Address", value: "12 MG Road, Kochi", wide: true },
  ],
  equipment: [
    { type: "Serialized", item: "Bosch iDesk", tag: "TAG-100, TAG-102", qty: 2, vendor: "" },
    { type: "Bulk", item: "XLR Cables", tag: "BULK-9", qty: 25, vendor: "" },
    { type: "Sub-rent", item: "Sennheiser EW", tag: "", qty: 2, vendor: "RentCo" },
  ],
};

describe("renderProjectPdf", () => {
  it("returns a PDF buffer for a populated project", async () => {
    const buffer = await renderProjectPdf(data);
    expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
    expect(buffer.length).toBeGreaterThan(1000);
  });

  it("returns a PDF buffer for a project with no equipment", async () => {
    const buffer = await renderProjectPdf({ ...data, equipment: [] });
    expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
  });
});
```

- [ ] **Step 5: Run test to verify it fails**

Run: `npx vitest run lib/project-export-pdf.test.ts`
Expected: FAIL — cannot resolve `./project-export-pdf`.

- [ ] **Step 6: Implement `lib/project-export-pdf.ts`**

- Import interop: `import * as pdfmakeModule from "pdfmake";` and `import Roboto from "pdfmake/fonts/Roboto";`, resolve the CJS instance via `(pdfmakeModule as { default?: typeof pdfmakeModule }).default ?? pdfmakeModule` so `this`-bound methods (`addFonts`, `createPdf`) are called on the instance. Call `addFonts(Roboto)`, `setUrlAccessPolicy(() => false)` and `setLocalAccessPolicy(() => true)` once at module scope.
- `renderProjectPdf` builds one `TDocumentDefinitions` and returns `pdfmake.createPdf(definition).getBuffer()`.
- Page: `A4`, `pageMargins: [48, 52, 48, 56]`, `info: { title: `Project ${data.jobId}`, author: orgName }` (from `./org`), `defaultStyle: { font: "Roboto", fontSize: 9, color: INK, lineHeight: 1.35 }`.
- Header content: org name upper-case (7.5, bold, MUTED, letterSpacing 0.8), the project name `data.eventName?.trim() || "Untitled project"` (20, bold, INK, margin `[0, 2, 0, 2]`), job id (9, MUTED), then a `canvas` horizontal line across the 499 content width (`lineWidth: 0.7`, `lineColor: RULE`, margin `[0, 14, 0, 16]`).
- Details: non-wide details as a borderless 4-column table `[90, "*", 90, "*"]` pairing consecutive entries; each cell is a stack of label (7, MUTED, characterSpacing 0.5, upper-case) and value (9.5, INK); an odd trailing entry spans the remaining three columns. Wide details follow as the same label/value stack full width. Omit nothing further — `data.details` is already non-empty only.
- Equipment: section title `Equipment (${data.equipment.length})` (11, bold, margin `[0, 22, 0, 10]`); table widths `[62, "*", 128, 30, 84]`, header row `Type / Item / Tag / Qty / Vendor` (7, bold, MUTED, upper-case; Qty right-aligned), repeated via the default `headerRows: 1`; row cells `[type, item, tag || "—", String(qty), vendor || "—"]` (8.5, INK; Qty right-aligned); layout with `hLineWidth` 0.5 and `hLineColor` RULE between rows only, `vLineWidth` 0, padding 6 top/bottom, 0 left/right. When `equipment` is empty, replace the table with `{ text: "No equipment on this project yet.", color: MUTED }`.
- Footer function: `Generated ${data.generatedOn}` left and `Page ${currentPage} of ${pageCount}` right (7.5, MUTED), with margin `[48, 20, 48, 0]`.

- [ ] **Step 7: Run test to verify it passes**

Run: `npx vitest run lib/project-export-pdf.test.ts`
Expected: PASS. If pdfmake prints access-policy warnings, the policy setters are missing.

- [ ] **Step 8: Commit**

```bash
git add package.json package-lock.json next.config.ts lib/pdfmake-fonts.d.ts lib/project-export-pdf.ts lib/project-export-pdf.test.ts
git commit -m "feat: render client project sheet as PDF"
```

---

### Task 3: XLSX renderer

**Files:**
- Create: `lib/project-export-xls.ts`
- Test: `lib/project-export-xls.test.ts`

**Interfaces:**
- Consumes: `ProjectExportData` from `./project-export`.
- Produces: `export async function renderProjectXlsx(data: ProjectExportData): Promise<Buffer>`.

- [ ] **Step 1: Write the failing test**

`lib/project-export-xls.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { renderProjectXlsx } from "./project-export-xls";
import type { ProjectExportData } from "./project-export";

const data: ProjectExportData = {
  jobId: "PRJ-2026-00042",
  eventName: "Annual Show",
  status: "on_site",
  generatedOn: "19/12/2026",
  details: [
    { label: "Client", value: "Acme" },
    { label: "Address", value: "12 MG Road, Kochi", wide: true },
  ],
  equipment: [
    { type: "Serialized", item: "Bosch iDesk", tag: "TAG-100, TAG-102", qty: 2, vendor: "" },
    { type: "Bulk", item: "XLR Cables", tag: "BULK-9", qty: 25, vendor: "" },
  ],
};

describe("renderProjectXlsx", () => {
  it("returns an XLSX (zip) buffer for a populated project", async () => {
    const buffer = await renderProjectXlsx(data);
    expect(buffer.subarray(0, 2).toString()).toBe("PK");
    expect(buffer.length).toBeGreaterThan(1000);
  });

  it("returns an XLSX buffer for a project with no equipment", async () => {
    const buffer = await renderProjectXlsx({ ...data, equipment: [] });
    expect(buffer.subarray(0, 2).toString()).toBe("PK");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/project-export-xls.test.ts`
Expected: FAIL — cannot resolve `./project-export-xls`.

- [ ] **Step 3: Implement `lib/project-export-xls.ts`**

- `const workbook = new ExcelJS.Workbook(); workbook.creator = orgName; workbook.created = new Date();`
- One sheet `Project`: columns A 22 (labels), B 42 (values, wrapped), C 46, D 8, E 26. A `Job number` row with `data.jobId`, then one row per `data.details` entry (labels bold; value cells `alignment: { vertical: "top", wrapText: true }`), a blank row, then `Equipment (n)` (bold), then the header row `["Type", "Item", "Tag", "Qty", "Vendor"]` bold with solid `#F5F5F7` fill and Qty header right-aligned. Data rows `[type, item, tag, qty, vendor]` with Qty numeric and right-aligned. When `equipment` is empty add one muted row `["No equipment on this project yet."]` under the header.
- Return `Buffer.from(await workbook.xlsx.writeBuffer())` (exceljs's declared buffer type is not Node's `Buffer`).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run lib/project-export-xls.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/project-export-xls.ts lib/project-export-xls.test.ts
git commit -m "feat: render project equipment as XLSX"
```

---

### Task 4: Loader and download route

**Files:**
- Create: `lib/project-export-data.ts`
- Create: `app/pm/projects/[id]/export/[format]/route.ts`

**Interfaces:**
- Consumes: `buildProjectDetails`, `buildEquipmentRows`, `exportFilename`, `ProjectExportData`, `ExportLine`, `ExportProject` from `./project-export`; `renderProjectPdf`; `renderProjectXlsx`; `createServerClient` from `@/lib/supabase/server`; `fetchAllRows` from `@/lib/supabase/fetch-all`; `getProfile` from `@/lib/auth`; `formatDate`, `companyDay` from `@/lib/when`; `logServerError` from `@/lib/errors`.
- Produces: `export async function loadProjectExport(id: string): Promise<ProjectExportData | null>`; `GET` route.

- [ ] **Step 1: Implement `lib/project-export-data.ts`**

- `supabase.from("projects").select("id, job_id, status, event_name, event_start_date, event_end_date, load_in_date, load_out_date, hall_name, address, city, notes, created_by, clients(name), project_types(name), venues(name)").eq("id", id).single()`; return `null` when there is no row.
- In parallel: `project_assignments` `user_id` for the project; `fetchAllRows<ExportLine>` of `project_items` selecting `quantity, subrent, asset_id, model_id, assets(asset_tag, name, kind, model_id, models(name, make)), models(name, make), suppliers(name)` ordered by `created_at desc` then `id` (`range`), for the project.
- Crew: load `profiles.full_name` for the assignment ids, drop empties, sort by name. PM name: `profiles.full_name` for `created_by` when set, else `null`.
- Return `{ jobId, eventName: project.event_name, status: project.status, generatedOn: formatDate(new Date().toISOString()) ?? companyDay(), details: buildProjectDetails(project, pmName, crew), equipment: buildEquipmentRows(lines) }`.

- [ ] **Step 2: Implement `app/pm/projects/[id]/export/[format]/route.ts`**

- `export async function GET(_request: Request, { params }: { params: Promise<{ id: string; format: string }> })`.
- `const profile = await getProfile(); if (!isPmLike(profile?.role)) return new Response("Not allowed.", { status: 403 });` (also add `app/pm-inv/projects/[id]/export/[format]/route.ts` re-exporting `GET`).
- Resolve params; if `format` is neither `"pdf"` nor `"xls"` → 404.
- In a try/catch (log with `logServerError("projects.export", error)` and return 500 `"Could not export this project."`): load the export, return 404 `"Project not found."` when `loadProjectExport(id)` returns null, throw on query errors, then pick `renderProjectPdf(data)` or `renderProjectXlsx(data)`, return `new Response(new Uint8Array(body), { headers })` with `Content-Type` `application/pdf` or `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, `Content-Disposition: attachment; filename="${exportFilename(data.jobId, data.eventName, format === "pdf" ? "pdf" : "xlsx")}"`, `Cache-Control: no-store`.

- [ ] **Step 3: Verify it compiles**

Run: `npm run typecheck`
Expected: PASS (no errors).

- [ ] **Step 4: Commit**

```bash
git add lib/project-export-data.ts "app/pm/projects/[id]/export/[format]/route.ts"
git commit -m "feat: add project export download route"
```

---

### Task 5: Project header buttons and full gate

**Files:**
- Modify: `app/pm/projects/[id]/page.tsx` (bottom of the page, around line 724)

**Interfaces:**
- Consumes: route from Task 4 at `/pm/projects/<id>/export/pdf` and `/xls`.
- Produces: two ghost download links beside the Delete project button.

- [ ] **Step 1: Add the links**

Replace the standalone `{isPM && <DeleteProject projectId={project.id} jobId={project.job_id} />}` at the bottom of the page with one centered row:

```tsx
<div className="flex flex-wrap items-center justify-center gap-2">
  {/* Route handlers stream a download; Link would client-navigate. */}
  <a href={areaLink(`/pm/projects/${project.id}/export/pdf`)} className="btn-ghost">
    PDF
  </a>
  <a href={areaLink(`/pm/projects/${project.id}/export/xls`)} className="btn-ghost">
    Excel
  </a>
  {isPM && <DeleteProject projectId={project.id} jobId={project.job_id} />}
</div>
```

Leave the header and every other section unchanged. `areaLink` keeps PM-INV users on `/pm-inv/...`.

- [ ] **Step 2: Run the full gate**

Run: `npm run typecheck && npm run lint && npm test && npm run build`
Expected: all pass; the build lists `/pm/projects/[id]/export/[format]` as a dynamic route.

- [ ] **Step 3: Commit**

```bash
git add "app/pm/projects/[id]/page.tsx"
git commit -m "feat: add project export buttons to the project header"
```

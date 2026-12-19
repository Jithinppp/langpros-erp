# Project export — PDF and Excel

## Intent

A PM sends a project to a client before load-in: what the job is and every
piece of gear coming. Today the only way to share that is a screenshot of the
project page. The export is a quiet, client-clean document — no internal
pricing, no scan history, no status noise beyond the job's own status.

## Goals

- One click each for a `.pdf` and a `.xlsx` download from the project page.
- Same content in both: all project details and all equipment on the project.
- Minimal, typographic layout that reads as a document, not a web page.
- Serialized gear of one model folds into a single row with a quantity and its
  asset tags listed — the same shape the PM already sees on the gear list.

## Non-goals

- No prices, rates, replacement costs, or purchase data.
- No checkout / scan / returns history.
- No per-role variants, no emailing, no saved export history.
- No export from the projects list; the project page is the entry point.

## Approaches considered

- **A. Server-generated files** — `pdfmake` for PDF, `exceljs` for XLSX, both
  streamed from one route. Direct download, identical data, no browser step.
  Chosen.
- **B. Print page for PDF + `exceljs` for XLSX** — zero PDF dependency and the
  app's own font, but the user must use the browser's print dialog and pick
  "Save as PDF". Rejected: a client-facing export should be a file.
- **C. `pdfkit` by hand** — one less library layer but no built-in tables or
  page-break handling, and no bundled Unicode font. Rejected: more code,
  worse output.

`pdfmake` bundles Roboto and handles table page breaks and repeated headers.
`exceljs` ships its own types. The old `xlsx` package on npm is abandoned and
is not used.

## Route

`GET /pm/projects/[id]/export/[format]` where `format` is `pdf` or `xls`.

- Role gate: `isPmLike(profile?.role)` (PM or PM-INV), matching the shared
  project page; otherwise `403`.
- Unknown format: `404`. Missing project: `404`.
- `Content-Disposition: attachment; filename="<job_id>-<event-slug>.<ext>"`,
  `Cache-Control: no-store`.
- The same handler is served under `/pm/projects/[id]/export/[format]` and
  `/pm-inv/projects/[id]/export/[format]` (re-export); the project page links
  via `areaHref` so PM-INV users stay in their area.
- Loader query errors fail the download with `500` and are logged — a failed
  query must never turn into a PDF/XLSX with missing crew or no equipment.

## Data

One loader, `lib/project-export.ts`, used by both formats:

- project row with `clients(name)`, `project_types(name)`, `venues(name)`;
- PM name from `profiles` via `created_by`;
- crew names via `project_assignments` → `profiles`;
- all `project_items` for the project, with the same joins the gear section
  already uses (`assets(...)`, `models(...)`, `suppliers(name)`).

Equipment shaping is a pure, tested function `buildEquipmentRows(lines)`:

| Line | Type | Item | Tag | Qty | Vendor |
|---|---|---|---|---|---|
| serialized asset, same model | Serialized | make + model | tags sorted, comma-joined | count | — |
| serialized asset, no model | Serialized | make + model / asset name | asset tag | 1 | — |
| kit | Kit | asset name | asset tag | 1 | — |
| bulk | Bulk | asset name | asset tag | line qty | — |
| numbered-unit model line | Numbered | make + model | — | line qty | — |
| sub-rent | Sub-rent | make + model | — | line qty | supplier name |

Order: Kit, Serialized, Bulk, Numbered, Sub-rent; within a type by item, then
tag. Blank cells render as an em dash in PDF and as an empty cell in XLSX.
Line notes are internal and are not exported.

## PDF layout (pdfmake)

A4 portrait, 48 pt margins, Roboto.

1. Header: organisation name in small caps grey, the project name (event name,
   or "Untitled project") as the title, job number under it, hairline rule.
2. Details: a two-pair grid — Client, Project type, Event, Status, Show times,
   Load-in, Load-out, Venue, Hall, PM in charge. Address spans the full width,
   then Crew, then Notes as a wrapping paragraph. Empty fields are omitted;
   "—" only where a value is structurally expected.
3. Equipment: section title with count, table of Type / Item / Tag / Qty /
   Vendor. Header row repeated on every page, hairline row separators, no
   zebra striping, quantity right-aligned. Long tag lists wrap inside the cell.
4. Footer: "Generated <date>" left, "Page n of m" right, 8 pt muted.

Empty equipment prints one muted row: "No equipment on this project yet."

Colours: ink `#1D1D1F`, muted `#686B82`, rules `#ECECF2`. No brand blue in the
document — it is a client sheet, not a screen.

## XLSX layout (exceljs)

- One sheet, `Project`: label column (bold, width 22) and value column (width
  42, wrapped), one row per detail plus Crew and Notes; a blank row; then
  `Equipment (n)`, the bold header row for Type / Item / Tag / Qty / Vendor
  with a `#F5F5F7` fill (Qty numeric and right-aligned), and the equipment
  rows.
- No formulas, no merged decoration beyond the header fill.

## UI

Two quiet links at the bottom of the project page, in the centered row next
to the Delete project button: `PDF` and `Excel` (`btn-ghost`). They are
downloads, not the page's primary action; nothing else changes on the page.
The hrefs go through `areaHref`, so PM-INV users stay under `/pm-inv`.

## Risks

- `pdfmake` and `exceljs` are Node-only; the route stays on the Node runtime.
  If Next's bundler trips on either, add them to `serverExternalPackages` in
  `next.config.ts`.
- `pdfmake`'s default Roboto covers Latin, Cyrillic, Greek and Vietnamese, not
  Devanagari or Malayalam. Names in those scripts would print as blanks. If the
  client base needs them, bundle a Noto Sans TTF and register it instead.

## Testing

- `buildEquipmentRows` unit tests: grouping, ordering, sub-rent, numbered,
  model-less serialized, empty input.
- Filename slug helper: sanitisation and fallback to the job number.
- Manual: download both files for a project with serialized, bulk, kit,
  numbered and sub-rent lines; open the PDF in a viewer and the XLSX in a
  spreadsheet app.

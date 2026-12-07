# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**INV — inventory manager (only role shipped).** One person, or a small handful, responsible for an AV company's gear: what it owns, where it physically sits, what it costs, and whether it is safe and serviced. Works from a desk on a laptop, and from a phone while standing at a shelf or loading a van.

**PM — project manager (schema-ready, no UI).** Assigns gear to projects and must not double-book it. *(Inferred from the approved spec, not confirmed with the user.)*

**PRO_INV — projects + inventory.** A manager who does both jobs; sees both areas and both sets of actions.

**TECH — technician (schema-ready, no UI; React Native app planned).** Sees the project, checks gear out and back in, records condition at both ends. *(Inferred from the approved spec, not confirmed with the user.)*

## Product Purpose

A single system for an AV company to track what gear it owns, where it is, and whether it is maintained — replacing the spread of spreadsheets, chat threads, and paper sign-out sheets that usually holds this together. Success means the inventory manager trusts the numbers enough to stop keeping a parallel copy.

Shipped INV-first, on one schema designed up front so PM and TECH do not require re-keying later.

## Positioning

One schema, three roles. Inventory, projects, and checkout are the same records — an asset assigned to a project *is* the asset, and the check-out log *is* the audit trail. A neighboring rental tool can copy the feature list but not the model: gear stays individually identified and visible while inside a kit, kits nest for free, and every mutation is written to an audit ledger by the database itself rather than by application code that can forget.

*(Inferred from the approved design spec, not confirmed with the user.)*

## Operating Context

- **Gear types:** serialized units, bulk consumables counted as one line, and kits that contain other assets. Ownership states: owned, sub-rental (borrowed in), client-owned gear in our care.
- **Physical reality:** nested locations — warehouse → rack → shelf; gear also moves to venues, halls, and vans for events. Cases and case numbers matter.
- **Maintenance:** recurring schedules (electrical safety tests, servicing) advance their own next-due date when a record is logged, alongside ad-hoc repairs.
- **Projects (PM, later):** a job has a type (SI, RSI, dry hire, AV), a client, an event, load-in and load-out dates, a venue and address. Double-booking is checked against that load-in → load-out window.
- **Asset tags:** auto-generated `{CATEGORY_CODE}-{NNNNN}`, globally unique, printable as QR labels stuck on the gear itself.
- **Vocabulary in use:** asset, model, category/subcategory, kit, bulk, serialized, min stock, low stock, maintenance schedule, sub-rental, load-in/load-out, check-out/check-in, audit log.

## Capabilities and Constraints

**Built:** INV login and dashboard (counts, low stock, due maintenance); equipment CRUD for serialized, bulk, and kits; catalog of categories → subcategories → models; nested locations; recurring and ad-hoc maintenance; multiple images per asset (Supabase Storage); kit assemble and dismantle; audit log viewer; role-based access via Supabase RLS.

**Deliberately not built:** PM project UI, TECH checkout UI, mobile app, standard-kit templates, reports UI, stocktake, quarantine statuses.

**Constraints:**
- Next.js App Router + TypeScript + Tailwind CSS v4 + Supabase (Postgres, Auth, Storage, RLS).
- The schema is full and versioned in migrations; anti-goal is re-keying it later. Ad-hoc or future fields go in `custom_fields jsonb`, not into new columns on impulse.
- React Native reuses the same backend and RLS rules.
- One total per bulk item — not per location.
- Project types are a table, not an enum, because PM adds them at runtime.

**Undecided:** the real operating scale (one manager or a team), whether PM/TECH are near-term or speculative, what tool this actually replaces, and whether reports are needed at all. *(Inferred: the build targets an AV company with a real warehouse and real jobs; not confirmed with the user.)*

## Brand Commitments

- Name: **LangPros** (the product ships as "LangPros ERP").
- Logo: four overlapping circles mark in `components/logo.tsx`.
- No confirmed brand voice, palette authority, or marketing claims — the current visual world is implementation choice, not a binding constraint.

## Evidence on Hand

- Approved product and schema spec: `docs/superpowers/specs/2026-11-14-inventory-design.md`.
- Build plan: `docs/superpowers/plans/2026-11-14-inventory-foundation.md`.
- Real schema and migrations: `supabase/migrations/`, sample data in `supabase/seed.sql`.
- Setup and behavior documentation: `README.md`.

**Absences future work must not invent:** no customer logos, testimonials, case studies, pricing, certifications, or usage metrics exist. Do not fabricate them.

## Product Principles

1. **One record, one truth.** An asset is the same row whether the inventory manager is looking at it or a technician is checking it out. No parallel copies.
2. **The database enforces what must never break.** Uniqueness, kit cycles, and the audit trail live in SQL and RLS, not in UI code that a second client can skip.
3. **Model the gear as it actually is.** Serialized, bulk, and kits are different things; kits contain real gear that stays individually visible.
4. **Designed once, shipped in slices.** INV first, but the schema must absorb PM and TECH without a migration rewrite.
5. **Operational honesty over polish.** Low stock, overdue maintenance, and who changed what must be visible and true; decoration never displaces them.

## Accessibility & Inclusion

No product-specific standard established beyond standard web expectations. Keyboard reachability, visible focus, and legible contrast are baseline, not an optional pass.

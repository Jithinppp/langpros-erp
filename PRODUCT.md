# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

One INV (inventory manager) at LangPros, an AV production company — currently
the only user, and the only role with a UI. They are replacing spreadsheets
kept by hand. Later roles, schema-ready but not built: PM (project managers who
assign gear to jobs) and TECH (technicians on site who check gear out and in),
the latter eventually through a React Native app on the same backend.

## Product Purpose

Track what AV gear the company owns, where it is, and whether it is maintained,
in one authoritative system instead of spreadsheets. Success: the inventory
manager can find any unit's location, status, and maintenance state on the
warehouse floor quickly enough that nobody has to ask, and the records stop
drifting from reality.

## Positioning

An internal tool built around AV rental reality rather than generic asset
tracking: shared model metadata with per-unit records, kits that are themselves
assets, globally unique printable asset tags, sub-rental and client-owned gear,
and an audit trail. One schema already spans inventory today and projects,
double-booking, and technician checkout later, so those phases extend it instead
of re-keying it.

## Operating Context

- Used in a warehouse: gear lives in cases, racks, and shelves; locations are
  nested (warehouse → rack → shelf).
- Asset tags are printed as QR labels and read at the shelf.
- Kits are assembled for jobs and dismantled afterward; children stay
  individually tracked.
- Some gear is sub-rented from other suppliers or belongs to clients and is in
  LangPros' care.
- Maintenance includes recurring schedules and electrical safety tests.
- Inventory is the first phase; project assignment and technician checkout come
  later on the same data.

## Capabilities and Constraints

Built: INV login and dashboard (counts, low stock, due maintenance), equipment
CRUD for serialized, bulk, and kit assets, catalog (categories → subcategories
→ models), nested locations, maintenance schedules and ad-hoc records, multiple
images per asset via Supabase Storage, audit trail written by DB triggers,
role-based access via Supabase RLS.

Constraints: Next.js App Router + TypeScript + Tailwind v4, Supabase Postgres/
Auth/Storage/RLS; schema versioned with Supabase migrations; React Native later
reuses the same backend and RLS rules; must-have fields are typed columns, ad-hoc
fields go in `custom_fields jsonb`; project types are a table, not an enum.

Undecided / out of scope now: PM project-creation UI, TECH checkout UI, mobile
app, reusable standard-kit templates, reports UI (utilization, overdue
returns). Bulk stock is one total per item — no per-location counts.

## Brand Commitments

Organisation name is white-label: read from `NEXT_PUBLIC_ORG_NAME` and shown in
the sidebar, auth screens and page title. There is no logo mark.
Existing interface and tokens in `app/globals.css` are the incumbent visual
authority; `DESIGN.md` is a reference note, not a mandate to restyle.

## Evidence on Hand

`supabase/seed.sql` holds sample data only — not real inventory, never quote it
as fact. There are no customers, testimonials, case studies, benchmarks, or
pricing evidence for this product, and none may be invented.

## Product Principles

1. INV first: ship the inventory manager's whole workflow before widening to
   other roles, and extend the schema rather than re-keying it.
2. Warehouse speed wins: a lookup has to be faster than asking a colleague,
   under gloves and bright light.
3. Every unit keeps its identity: asset tags are globally unique and printable;
   kits and kits' children, bulk and serialized items are all findable.
4. Nothing changes silently: every create, update, and delete stays in the audit
   trail.
5. Parity before features: match what the spreadsheet actually did before
   adding capabilities it never needed.

## Accessibility & Inclusion

The inventory manager works on their feet in a bright warehouse, often with
gloves: large touch targets, high contrast, and legible labels are real needs
rather than polish.

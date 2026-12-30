# LangPros ERP — Inventory

Inventory, project management and checkout for an AV company. Next.js + Supabase
web app with role areas for INV, PM, PM-INV, TECH and ADMIN, plus the Expo mobile
companion in `mobile/`.

## Stack

- **Next.js 16** (App Router, TypeScript, Tailwind CSS v4, Turbopack)
- **Supabase** (Postgres, Auth, Storage, RLS)
- **Vitest** for pure-logic unit tests

## Setup

### 1. Create a Supabase project

1. Go to [supabase.com](https://supabase.com) and create a project.
2. Note the **Project URL** and **anon key** from *Project Settings → API*.

### 2. Apply the schema and seed

Open the **SQL Editor** in the Supabase dashboard and run, in order:

1. Every file in `supabase/migrations/`, in numeric order (`0001_…` first).
2. `supabase/seed.sql` (optional sample data)

The seed bumps the asset-tag sequence past its sample tags, so generated tags
won't collide.

### 3. Create the first user

1. In the dashboard, go to **Authentication → Users → Add user** and create a
   user with an email + password.
2. The `0002` trigger auto-creates a `profiles` row with role `TECH`. Promote it
   to the job that user does:

```sql
-- Inventory manager
update public.profiles set role = 'INV' where id = '<user-uuid>';
-- Project manager
update public.profiles set role = 'PM' where id = '<user-uuid>';
-- Both projects and inventory (lands on /pm-inv)
update public.profiles set role = 'PM-INV' where id = '<user-uuid>';
-- Technician
update public.profiles set role = 'TECH' where id = '<user-uuid>';
-- Administrator (all areas + /admin/features access control)
update public.profiles set role = 'ADMIN' where id = '<user-uuid>';
-- If an earlier draft left PM_INV / PRO_INV in the enum, run
-- migration 0042 once to normalise the profile and remove those labels.
```

(`<user-uuid>` is shown in the Users table, or returned by the add-user step.)

### 4. Configure the app

```bash
cp .env.local.example .env.local
```

Fill in:

```
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key>
NEXT_PUBLIC_ORG_NAME=LangPros
NEXT_PUBLIC_CURRENCY=USD
NEXT_PUBLIC_TIMEZONE=Asia/Dubai
```

`NEXT_PUBLIC_ORG_NAME` is the white-label name shown in the sidebar, auth
screens and page title. Set it per deployment; if it is missing the app falls
back to “Inventory”.

`NEXT_PUBLIC_CURRENCY` is the ISO 4217 code used to format every money value
(e.g. `USD`, `AED`, `EUR`, `INR`). Defaults to `USD`.

`NEXT_PUBLIC_TIMEZONE` is the IANA zone used for “today / overdue / due soon”
logic (e.g. `Asia/Dubai`, `America/New_York`, `Europe/London`). Defaults to
`Asia/Dubai`. Change both when shipping to another region.

### 5. Run

```bash
npm install
npm run dev
```

Open http://localhost:3000 and sign in as the INV user.

## Scripts

| Command              | What it does                        |
| -------------------- | ----------------------------------- |
| `npm run dev`        | Start the dev server                |
| `npm run build`      | Production build                    |
| `npm run typecheck`  | `tsc --noEmit`                      |
| `npm test`           | Vitest unit tests (pure logic)      |

## Data model

See `docs/superpowers/specs/2026-11-14-inventory-design.md` for the full
schema and the decisions behind it. Hand-written DB types live in
`lib/types.ts`; regenerate them later with `supabase gen types typescript`
once the Supabase CLI is available.

## Key behaviors

- **Asset tags** are auto-generated as `{CATEGORY_CODE}-{NNNNN}` (kits are
  `KIT-{NNNNN}`). The code comes from the model's top-level category.
- **Kits** are first-class containers (`kits` + `kit_items`) holding serialized
  assets; assets keep their own inventory identity. Archiving a kit releases its
  assets back to the pool.
- **Archiving:** every entity uses soft delete (`deleted_at`); archived pages are
  read-only and there is no permanent delete in the app.
- **Roles:** INV, PM, PM-INV, TECH and ADMIN. ADMIN has full access and manages
  per-role feature switches in the web admin area.
- **Bulk items** have a `quantity` and `min_stock`; the dashboard flags
  anything at or below `min_stock`.
- **Maintenance** is either a recurring schedule (advances `next_due_date` on
  each logged record) or an ad-hoc record.
- **Audit trail** is written automatically by a DB trigger on every
  create/update/delete of inventory records.

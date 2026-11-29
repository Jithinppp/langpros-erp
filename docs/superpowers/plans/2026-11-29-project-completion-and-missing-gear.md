# Project Completion Guard & Missing Gear Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prevent projects from completing with unreturned gear, provide a "Mark Missing" workflow for serialized assets, numbered devices, and counts, and expose completed projects on `/tech`.

**Architecture:** Database trigger on `projects.status` update enforces project completion rules; new `mark_checkout_missing` RPC updates asset/unit statuses to `'missing'` and timestamps checkout rows; Next.js server actions surface user actions and handle error messaging.

**Tech Stack:** Next.js (App Router), Supabase (PostgreSQL, PL/pgSQL RPCs & triggers), TypeScript, Tailwind CSS, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-29-project-completion-and-missing-gear-design.md`

## Global Constraints

- Never alter applied migrations (`0001` to `0032`); put all schema/RPC changes in `supabase/migrations/0033_missing_gear_and_completion_guard.sql`.
- Both `PM` (assigned) and `INV` roles must be authorized to invoke `mark_checkout_missing`.
- Tech project views must display all projects (active, completed, cancelled) with active projects sorted first.

## Review Focus

- **Open checkout blocking completion:** Attempting to complete a project with open checkouts MUST fail at the database level.
- **Marking missing updates asset status:** Marking a serialized asset or numbered unit missing MUST change its status to `'missing'`.
- **Marking missing unblocks completion:** Once all open checkouts are marked missing or checked in, setting project status to `completed` MUST succeed.

---

### Task 1: Database Migration (`0033_missing_gear_and_completion_guard.sql`)

**Files:**
- Create: `supabase/migrations/0033_missing_gear_and_completion_guard.sql`

**Interfaces:**
- Consumes: Existing `checkouts`, `assets`, `numbered_units`, `projects` tables.
- Produces: `mark_checkout_missing` RPC, `trg_check_project_completion_gear` trigger, `'missing'` value in `asset_status` enum, `missing_at` & `missing_notes` columns in `checkouts`.

- [ ] **Step 1: Write migration SQL file**

Write `supabase/migrations/0033_missing_gear_and_completion_guard.sql`:

```sql
-- Migration 0033: Add 'missing' asset status, missing fields to checkouts, RPC to mark missing, and project completion guard trigger.

ALTER TYPE public.asset_status ADD VALUE IF NOT EXISTS 'missing';

ALTER TABLE public.checkouts
  ADD COLUMN IF NOT EXISTS missing_at timestamptz,
  ADD COLUMN IF NOT EXISTS missing_notes text;

CREATE OR REPLACE FUNCTION public.mark_checkout_missing(
  p_checkout uuid,
  p_notes text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.checkouts%ROWTYPE;
BEGIN
  SELECT * INTO v_row FROM public.checkouts
   WHERE id = p_checkout AND checked_in_at IS NULL AND missing_at IS NULL;

  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'Checkout not found, already checked in, or already marked missing';
  END IF;

  IF NOT (coalesce(public.is_inv(), false) OR (v_row.project_id IS NOT NULL AND public.is_assigned(v_row.project_id))) THEN
    RAISE EXCEPTION 'Only assigned project managers or inventory managers can mark items missing';
  END IF;

  IF v_row.asset_id IS NOT NULL THEN
    UPDATE public.assets SET status = 'missing', updated_at = now() WHERE id = v_row.asset_id;
  ELSIF v_row.unit_id IS NOT NULL THEN
    UPDATE public.numbered_units SET status = 'missing', updated_at = now() WHERE id = v_row.unit_id;
  END IF;

  UPDATE public.checkouts
     SET missing_at = now(),
         missing_notes = nullif(p_notes, '')
   WHERE id = p_checkout;

  RETURN v_row.id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.mark_checkout_missing(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.check_project_completion_gear()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_open_count integer;
BEGIN
  IF NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status <> 'completed') THEN
    SELECT count(*) INTO v_open_count
      FROM public.checkouts
     WHERE project_id = NEW.id
       AND checked_in_at IS NULL
       AND missing_at IS NULL;

    IF v_open_count > 0 THEN
      RAISE EXCEPTION 'Cannot complete project: % item(s) are still out and not marked missing', v_open_count;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_check_project_completion_gear ON public.projects;
CREATE TRIGGER trg_check_project_completion_gear
  BEFORE UPDATE ON public.projects
  FOR EACH ROW
  EXECUTE FUNCTION public.check_project_completion_gear();
```

- [ ] **Step 2: Verify SQL syntax**

Run: Check migration file syntax visually and verify SQL structure.

- [ ] **Step 3: Commit migration**

```bash
git add supabase/migrations/0033_missing_gear_and_completion_guard.sql
git commit -m "feat(db): add missing gear columns, mark_checkout_missing RPC, and project completion trigger"
```

---

### Task 2: Type Definitions & Status UI Components

**Files:**
- Modify: `lib/types.ts`
- Modify: `components/status-badge.tsx`
- Modify: `components/asset-filter-bar.tsx`
- Test: `lib/status-badge.test.ts`

**Interfaces:**
- Consumes: `AssetStatus` from `lib/types.ts`.
- Produces: Updated `AssetStatus` type including `"missing"`, badge styling for `"missing"`.

- [ ] **Step 1: Write failing test for status badge / asset status types**

Create `lib/status-badge.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import { ASSET_STATUSES } from "./types";

describe("AssetStatus types", () => {
  it("includes missing in ASSET_STATUSES", () => {
    expect(ASSET_STATUSES).toContain("missing");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/status-badge.test.ts`
Expected: FAIL ("missing" not in ASSET_STATUSES).

- [ ] **Step 3: Update `lib/types.ts`, `components/status-badge.tsx`, and `components/asset-filter-bar.tsx`**

1. In `lib/types.ts`:
   - Update `export type AssetStatus = "available" | "checked_out" | "in_repair" | "retired" | "missing";`
   - Update `export const ASSET_STATUSES: AssetStatus[] = ["available", "checked_out", "in_repair", "retired", "missing"];`

2. In `components/status-badge.tsx`:
   - Add `missing: "bg-red-50 text-red-700 font-medium"` to `STYLES`.

3. In `components/asset-filter-bar.tsx`:
   - Add `{ value: "missing", label: "Missing" }` to `STATUSES`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run lib/status-badge.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/types.ts components/status-badge.tsx components/asset-filter-bar.tsx lib/status-badge.test.ts
git commit -m "feat(types): add missing asset status to types, badge styles, and filters"
```

---

### Task 3: Show All Projects on Tech Page (`app/tech/page.tsx`)

**Files:**
- Modify: `app/tech/page.tsx`

**Interfaces:**
- Consumes: Supabase `projects` query.
- Produces: List of active, completed, and cancelled projects on `/tech`.

- [ ] **Step 1: Update query and UI in `app/tech/page.tsx`**

In `app/tech/page.tsx`:
1. Remove `.not("status", "in", '("completed","cancelled")')` filter.
2. Sort projects so active/prep/on_site come before completed/cancelled.
3. Add subtle styling/badge (e.g., dimmed text) for completed or cancelled projects.

- [ ] **Step 2: Run type check**

Run: `npx tsc --noEmit`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add app/tech/page.tsx
git commit -m "feat(tech): display all projects including completed and cancelled"
```

---

### Task 4: Server Actions & Project Detail UI for Missing Gear & Completion Guard

**Files:**
- Modify: `app/pm/actions.ts`
- Modify: `app/pm/projects/[id]/page.tsx`
- Modify: `app/tech/actions.ts` (if needed for rpcMessage)

**Interfaces:**
- Consumes: `mark_checkout_missing` RPC, `setProjectStatus` server action.
- Produces: `markCheckoutMissing` server action, Outstanding Gear card on Project detail page, completion error handling in `setProjectStatus`.

- [ ] **Step 1: Add `markCheckoutMissing` and handle completion errors in `app/pm/actions.ts`**

In `app/pm/actions.ts`:
1. Update `setProjectStatus`:
   When `supabase.from("projects").update({ status })` returns an error, check if `error.message` includes `"Cannot complete project"`. If so, redirect with friendly banner: `redirect(`/pm/projects/${id}?error=${encodeURIComponent(error.message)})`.
2. Add `markCheckoutMissing` action:
   ```typescript
   export async function markCheckoutMissing(formData: FormData) {
     const supabase = await createServerClient();
     const checkoutId = text(formData, "checkout_id");
     const projectId = text(formData, "project_id");
     const notes = text(formData, "notes");
     const back = projectId ? `/pm/projects/${projectId}` : "/pm";

     if (!checkoutId) {
       redirect(`${back}?error=${encodeURIComponent("Missing checkout ID.")}`);
     }

     const { error } = await supabase.rpc("mark_checkout_missing", {
       p_checkout: checkoutId,
       p_notes: notes ?? null,
     });

     if (error) {
       logServerError("projects.markCheckoutMissing", error);
       redirect(`${back}?error=${encodeURIComponent(error.message || "Could not mark item as missing.")}`);
     }

     revalidatePath(back);
     redirect(`${back}?ok=${encodeURIComponent("Item marked as missing.")}`);
   }
   ```

- [ ] **Step 2: Add Outstanding Gear section in `app/pm/projects/[id]/page.tsx`**

In `app/pm/projects/[id]/page.tsx`:
1. Filter `returnRows` for unresolved checkouts: `const openUnresolved = returns.filter((r) => !r.checked_in_at && !r.missing_at);` (need to select `missing_at` in checkouts query).
2. Render an **Outstanding & Missing Gear** card showing unresolved items with a "Mark missing" form action calling `markCheckoutMissing` (available to `isPM` and `profile?.role === "INV"`).

- [ ] **Step 3: Run TypeScript check & Build**

Run: `npx tsc --noEmit && npx next build`
Expected: PASS

- [ ] **Step 4: Run Vitest & ESLint**

Run: `npx vitest run && npx eslint .`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add app/pm/actions.ts app/pm/projects/[id]/page.tsx
git commit -m "feat(pm): add markCheckoutMissing action, outstanding gear card, and completion guard error handling"
```

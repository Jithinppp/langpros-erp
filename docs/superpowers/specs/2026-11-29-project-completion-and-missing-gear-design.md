# Project Completion Guard & Missing Gear Workflow

**Date:** 2026-11-29  
**Status:** Proposed  

## Intent & Context

Currently, a project manager can change a project's status to `completed` even if gear (serialized assets, numbered units/devices, or bulk counts) is still checked out in the field. Furthermore, technicians visiting `/tech` cannot see past/completed projects, limiting their visibility into historical gear lists or past assignments.

This feature enforces that a project **cannot** be completed until every checked-out item is accounted for — either by being checked back in or explicitly marked as **missing**. It also opens visibility for technicians to view all projects including completed ones.

---

## Goals & Non-Goals

### Goals
1. **Show All Projects for Techs:** On `/tech` (and tech project views), show active, completed, and cancelled projects, keeping active projects at the top and visually dimming finished ones.
2. **Completion Guard:** Prevent setting a project status to `completed` (both via DB function/trigger and App Server Action) if any checkouts for that project have `checked_in_at IS NULL` and `missing_at IS NULL`.
3. **Mark Items as Missing:** Allow both **PM** (Project Manager assigned/creating) and **INV** (Inventory Manager) roles to mark unresolved checkouts as missing.
4. **Support Assets & Numbered Devices:** Mark missing serialized assets and numbered units (devices) as `missing` in `asset_status`, removing them from available stock counts.
5. **Support Bulk/Model Counts:** Allow marking unresolved bulk/model count checkouts as missing to resolve the checkout row for project completion.

### Non-Goals
- Automatic invoicing/financial write-offs for missing gear.
- Complex insurance claim management workflows.

---

## Approaches Considered

- **Option A (Selected):** Add `'missing'` to `asset_status` enum. Add `missing_at` & `missing_notes` to `checkouts`. Block project completion at DB and App levels until all checkouts are either checked in or marked missing. Allow PM and INV roles to execute "Mark missing".
- **Option B:** Close checkouts with a note while keeping asset status `checked_out`. *(Rejected: Lost gear looks like it is still on-site in the field forever, skewing stock).*
- **Option C:** Require mandatory check-in for all items with no missing state. *(Rejected: Forces users to record fake check-ins for lost gear, ruining audit trails).*

---

## Detailed Design

### 1. Database & Migration (`supabase/migrations/0033_missing_gear_and_completion_guard.sql`)

1. **Enum Update:**
   ```sql
   ALTER TYPE public.asset_status ADD VALUE IF NOT EXISTS 'missing';
   ```
2. **Table Update:**
   ```sql
   ALTER TABLE public.checkouts
     ADD COLUMN IF NOT EXISTS missing_at timestamptz,
     ADD COLUMN IF NOT EXISTS missing_notes text;
   ```
3. **RPC `mark_checkout_missing`:**
   ```sql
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

     -- Permission check: PM assigned to project or INV role
     IF NOT (coalesce(public.is_inv(), false) OR (v_row.project_id IS NOT NULL AND public.is_assigned(v_row.project_id))) THEN
       RAISE EXCEPTION 'Only assigned project managers or inventory managers can mark items missing';
     END IF;

     -- Update asset / numbered unit status if applicable
     IF v_row.asset_id IS NOT NULL THEN
       UPDATE public.assets SET status = 'missing', updated_at = now() WHERE id = v_row.asset_id;
     ELSIF v_row.unit_id IS NOT NULL THEN
       UPDATE public.numbered_units SET status = 'missing', updated_at = now() WHERE id = v_row.unit_id;
     END IF;

     -- Mark checkout missing
     UPDATE public.checkouts
        SET missing_at = now(),
            missing_notes = nullif(p_notes, '')
      WHERE id = p_checkout;

     RETURN v_row.id;
   END;
   $$;
   ```

4. **Trigger for Project Completion Guard:**
   ```sql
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

---

### 2. Application & UI Changes

1. **Tech Projects List (`app/tech/page.tsx`)**:
   - Query all projects without `.not("status", "in", '("completed","cancelled")')`.
   - Sort active projects first (e.g. `load_in_date`), then completed/cancelled projects.
   - Render completed/cancelled items with muted styling and a status badge.

2. **Project Detail Page (`app/pm/projects/[id]/page.tsx` & actions)**:
   - Calculate open/unresolved checkouts: `checked_in_at IS NULL AND missing_at IS NULL`.
   - Display an **Outstanding / Missing Gear** card when open checkouts exist.
   - Provide a "Mark Missing" action for PM and INV roles on unresolved lines.
   - Show clear error messages in `setProjectStatus` when completion is blocked by unreturned/unmarked gear.

3. **Asset & Unit Status Displays**:
   - Add `"missing"` to `AssetStatus` in `lib/types.ts`.
   - Update `STATUS_STYLES` in `components/status-badge.tsx` (e.g., `missing: "bg-red-50 text-red-700 font-medium"`).
   - Update `STATUSES` in `components/asset-filter-bar.tsx`.

---

## Verification Plan

1. Run `npx tsc --noEmit` and `npx eslint .`.
2. Run `npx vitest run`.
3. Run `npx next build`.
4. Add unit test for status badge / filter helpers if needed.

-- 0033: Add 'missing' asset status, missing fields to checkouts,
-- RPC to mark a checkout missing, and a trigger that blocks project
-- completion while items are still out.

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

  -- INV managers can mark anything missing; PMs assigned to the project or
  -- who created it can mark items missing on their own projects.
  IF NOT (
    coalesce(public.is_inv(), false)
    OR public.is_assigned(v_row.project_id)
    OR (
      public.is_pm()
      AND EXISTS (
        select 1 from public.projects
         where id = v_row.project_id and created_by = auth.uid()
      )
    )
  ) THEN
    RAISE EXCEPTION 'Only project managers, inventory managers, or assigned crew can mark items missing';
  END IF;

  -- Remove the item from available stock by marking it missing.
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

-- A project cannot move to completed while any checkout is still out
-- and has not been marked missing.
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

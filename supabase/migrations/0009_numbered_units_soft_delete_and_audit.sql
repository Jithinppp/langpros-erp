-- Numbered units are never hard-deleted: "delete" stamps deleted_at and the
-- app treats stamped rows as gone. The shared audit trigger now covers the
-- table too, so every create/edit/delete lands in the audit log.

alter table public.numbered_units add column deleted_at timestamptz;

create index numbered_units_active_idx
  on public.numbered_units (model_id)
  where deleted_at is null;

create trigger trg_audit_numbered_units
  after insert or update or delete on public.numbered_units
  for each row execute function public.audit_log();

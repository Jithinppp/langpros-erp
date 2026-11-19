-- audit_logs becomes logs, matching the "Log" page. Triggers keep firing
-- through the renames (they bind by oid); only the function body names the
-- table, so the function is redeclared right after its rename.

alter table public.audit_logs rename to logs;
alter table public.logs rename constraint audit_logs_pkey to logs_pkey;
alter index public.idx_audit_logs_entity rename to idx_logs_entity;
alter policy audit_logs_inv_read on public.logs rename to logs_inv_read;

alter trigger trg_audit_assets on public.assets rename to trg_log_assets;
alter trigger trg_audit_models on public.models rename to trg_log_models;
alter trigger trg_audit_categories on public.categories rename to trg_log_categories;
alter trigger trg_audit_locations on public.locations rename to trg_log_locations;
alter trigger trg_audit_maintenance_schedules on public.maintenance_schedules rename to trg_log_maintenance_schedules;
alter trigger trg_audit_maintenance_records on public.maintenance_records rename to trg_log_maintenance_records;
alter trigger trg_audit_numbered_units on public.numbered_units rename to trg_log_numbered_units;

alter function public.audit_log() rename to log;

create or replace function public.log()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_entity_id uuid;
  v_before jsonb;
  v_after jsonb;
begin
  if tg_op = 'DELETE' then
    v_entity_id := old.id;
    v_before := to_jsonb(old);
    v_after := null;
  elsif tg_op = 'UPDATE' then
    v_entity_id := new.id;
    v_before := to_jsonb(old);
    v_after := to_jsonb(new);
  else
    v_entity_id := new.id;
    v_before := null;
    v_after := to_jsonb(new);
  end if;

  insert into public.logs (actor_id, action, entity, entity_id, before, after)
  values (auth.uid(), tg_op, tg_table_name, v_entity_id, v_before, v_after);

  return coalesce(new, old);
end;
$$;

-- Post-review fixes for the PM module. Safe after 0013 in either state.

-- checkin_case: the unit status flip is scoped to exactly the rows the
-- function just closed, so a unit checked out on ANOTHER project can never
-- be silently freed by this case coming home.
create or replace function public.checkin_case(p_case uuid, p_project uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_units uuid[];
begin
  if not public.is_assigned(p_project) then
    raise exception 'You are not assigned to this project';
  end if;

  with closed as (
    update public.checkouts c
       set checked_in_at = now()
     where c.project_id = p_project
       and c.checked_in_at is null
       and c.unit_id in (
         select id from public.numbered_units
          where case_id = p_case and deleted_at is null
       )
    returning c.unit_id
  )
  select array_agg(unit_id) into v_units from closed;

  if coalesce(array_length(v_units, 1), 0) > 0 then
    update public.numbered_units
       set status = 'available', updated_at = now()
     where id = any(v_units) and status = 'checked_out';
  end if;

  return coalesce(array_length(v_units, 1), 0);
end;
$$;

-- Only the counting functions write here; nobody reads it directly.
alter table public.job_counters enable row level security;

-- PM sees project checkouts, not technicians' personal loan history.
drop policy if exists checkouts_pm_read on public.checkouts;
create policy checkouts_pm_read on public.checkouts
  for select using (public.is_pm() and project_id is not null);

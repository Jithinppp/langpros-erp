-- A case scan used to check out every available unit in the case, even when
-- the project planned fewer: scan a case of 10 receivers onto a 3-receiver
-- plan and 10 go out, while other jobs still see the other 7 as free. Take
-- only what is left of the plan, per model.
create or replace function public.checkout_case(p_case uuid, p_project uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
  v_units uuid[];
begin
  if not public.is_assigned(p_project) then
    raise exception 'You are not assigned to this project';
  end if;
  if exists (
    select 1 from public.projects
     where id = p_project and status in ('completed', 'cancelled')
  ) then
    raise exception 'That project is completed or cancelled';
  end if;

  if not exists (
    select 1 from public.numbered_units
     where case_id = p_case and deleted_at is null and status = 'available'
  ) then
    raise exception 'That case has no units available';
  end if;

  -- Scanning the wrong case is still an error: every available unit must be a
  -- model the project planned as owned gear.
  if exists (
    select 1 from public.numbered_units u
     where u.case_id = p_case and u.deleted_at is null and u.status = 'available'
       and not exists (
         select 1 from public.project_items pi
          where pi.project_id = p_project
            and pi.subrent = false
            and pi.model_id = u.model_id
       )
  ) then
    raise exception 'That case has units not on this project''s gear list';
  end if;

  with planned as (
    select pi.model_id, sum(pi.quantity) as qty
      from public.project_items pi
     where pi.project_id = p_project
       and pi.subrent = false
       and pi.model_id is not null
     group by pi.model_id
  ), out_now as (
    select c.model_id, sum(c.quantity) as qty
      from public.checkouts c
     where c.project_id = p_project
       and c.checked_in_at is null
       and c.quantity is not null
     group by c.model_id
  ), candidates as (
    select u.id,
           row_number() over (partition by u.model_id order by u.code) as rn,
           coalesce(p.qty, 0) - coalesce(o.qty, 0) as remaining
      from public.numbered_units u
      join planned p on p.model_id = u.model_id
      left join out_now o on o.model_id = u.model_id
     where u.case_id = p_case
       and u.deleted_at is null
       and u.status = 'available'
  )
  select array_agg(id) into v_units
    from candidates
   where rn <= remaining;

  v_count := coalesce(array_length(v_units, 1), 0);
  if v_count = 0 then
    raise exception 'That case has no units left in the plan';
  end if;

  insert into public.checkouts (unit_id, project_id, user_id, checked_out_at)
  select u.id, p_project, auth.uid(), now()
    from public.numbered_units u
   where u.id = any(v_units);

  update public.numbered_units
     set status = 'checked_out', updated_at = now()
   where id = any(v_units) and status = 'available';

  return v_count;
end;
$$;

grant execute on function public.checkout_case(uuid, uuid) to authenticated;

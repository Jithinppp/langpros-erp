-- Project soft delete goes through a security-definer door, like the scan
-- functions: the stamping update runs as the table owner, so no policy
-- wrangling around it, and every rule is validated inside the function.
create or replace function public.soft_delete_project(p_project uuid, p_confirm text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job text;
  v_open integer;
begin
  if not coalesce(public.is_pm(), false) then
    raise exception 'Only the project manager can delete a project';
  end if;

  select job_id into v_job from public.projects where id = p_project;
  if v_job is null then
    raise exception 'Project not found';
  end if;
  if p_confirm is distinct from v_job then
    raise exception 'Type the job number (%) exactly to confirm', v_job;
  end if;

  select count(*) into v_open from public.checkouts
   where project_id = p_project and checked_in_at is null;
  if v_open > 0 then
    raise exception 'Gear is still out on this project (%) — check it all back in first', v_open;
  end if;

  update public.projects set deleted_at = now() where id = p_project;
  delete from public.project_assignments where project_id = p_project;
end;
$$;

grant execute on function public.soft_delete_project(uuid, text) to authenticated;

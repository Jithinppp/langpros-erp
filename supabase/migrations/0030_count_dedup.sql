-- A count line may hold one open checkout row at a time. The tech console
-- matches open counts by model/asset (not by gear-line identity), so a
-- resubmit — double click, second tab — must not book the project twice.
create or replace function public.confirm_count_out(
  p_project uuid,
  p_model uuid,
  p_asset uuid,
  p_qty integer
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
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
  if (p_model is null) = (p_asset is null) then
    raise exception 'Pick a model or an asset to count';
  end if;
  if p_qty is null or p_qty < 1 or p_qty > 10000 then
    raise exception 'Count must be between 1 and 10000';
  end if;
  if exists (
    select 1 from public.checkouts
     where project_id = p_project
       and checked_in_at is null
       and quantity is not null
       and ((p_model is not null and model_id = p_model)
            or (p_asset is not null and asset_id = p_asset))
  ) then
    raise exception 'That count is already confirmed out — check it back in first';
  end if;

  insert into public.checkouts (model_id, asset_id, project_id, user_id, quantity, checked_out_at)
  values (p_model, p_asset, p_project, auth.uid(), p_qty, now())
  returning id into v_id;

  return v_id;
end;
$$;

grant execute on function public.confirm_count_out(uuid, uuid, uuid, integer) to authenticated;

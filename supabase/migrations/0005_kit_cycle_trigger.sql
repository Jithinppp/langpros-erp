-- Prevent kit cycles at the data layer. The app guards this too
-- (lib/kits.ts), but any other client must not be able to create a cycle.
create or replace function public.prevent_kit_cycle()
returns trigger
language plpgsql
as $$
declare
  v_cycle boolean;
begin
  if new.parent_kit_id is null or new.id is null then
    return new;
  end if;

  with recursive chain(id) as (
    select new.parent_kit_id
    union all
    select a.parent_kit_id
    from public.assets a
    join chain c on a.id = c.id
    where a.parent_kit_id is not null
  )
  select exists (select 1 from chain where id = new.id) into v_cycle;

  if v_cycle then
    raise exception 'Cannot place a kit inside one of its own descendants';
  end if;

  return new;
end;
$$;

create trigger trg_assets_no_kit_cycle
  before insert or update on public.assets
  for each row execute function public.prevent_kit_cycle();

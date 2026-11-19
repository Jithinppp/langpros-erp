-- Model codes and per-model counters for catalog-derived tags.
-- Prefix = category codes (root first) + model code; the number that follows
-- comes from models.last_number so each model has its own run.

alter table public.models add column code text;
alter table public.models add column last_number integer not null default 0;

update public.categories set code = upper(code) where code is not null;

create unique index if not exists categories_code_upper_key
  on public.categories (upper(code)) where code is not null;
create unique index if not exists models_code_upper_key
  on public.models (category_id, upper(code)) where code is not null;

-- Null model = kits, which keep the global sequence.
create or replace function public.next_asset_numbers(p_model uuid, p_count integer)
returns bigint[]
language plpgsql
security definer
set search_path = public
as $$
declare
  start_n bigint;
begin
  if p_count is null or p_count < 1 or p_count > 10000 then
    raise exception 'Count must be between 1 and 10000';
  end if;

  if p_model is null then
    return array(select nextval('asset_tag_seq'::regclass) from generate_series(1, p_count));
  end if;

  update public.models
     set last_number = last_number + p_count
   where id = p_model
  returning last_number into start_n;

  if start_n is null then
    raise exception 'Unknown model %', p_model;
  end if;

  return array(select n from generate_series(start_n - p_count + 1, start_n) n);
end;
$$;

grant execute on function public.next_asset_numbers(uuid, integer) to authenticated;

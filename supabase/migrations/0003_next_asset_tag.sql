-- Expose the tag sequence to the app via RPC.
create or replace function public.next_asset_tag()
returns bigint
language sql
as $$
  select nextval('asset_tag_seq'::regclass);
$$;

grant usage on sequence public.asset_tag_seq to authenticated;
grant execute on function public.next_asset_tag() to authenticated;

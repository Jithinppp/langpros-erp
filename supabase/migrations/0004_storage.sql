-- Public-read, INV-write bucket for asset photos.
insert into storage.buckets (id, name, public)
values ('asset-images', 'asset-images', true)
on conflict (id) do nothing;

create policy asset_images_public_read on storage.objects
  for select using (bucket_id = 'asset-images');

create policy asset_images_inv_insert on storage.objects
  for insert with check (bucket_id = 'asset-images' and public.is_inv());

create policy asset_images_inv_delete on storage.objects
  for delete using (bucket_id = 'asset-images' and public.is_inv());

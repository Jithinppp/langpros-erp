-- Assets stop hard-deleting: "delete" stamps deleted_at, and the INV policy
-- hides stamped rows so every existing query filters them with no app change.
alter table public.assets add column deleted_at timestamptz;

alter policy assets_inv_all on public.assets
  using (public.is_inv() and deleted_at is null)
  with check (public.is_inv());

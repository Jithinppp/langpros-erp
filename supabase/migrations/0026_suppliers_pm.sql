-- Suppliers are managed by both inventory and the project manager:
-- PMs add who they sub-rent from, INV keeps the master list. Permissive
-- with the existing INV policy, so either role can write.
create policy suppliers_pm_all on public.suppliers
  for all using (public.is_pm()) with check (public.is_pm());

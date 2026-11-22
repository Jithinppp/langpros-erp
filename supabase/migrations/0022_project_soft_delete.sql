-- Project deletion is a soft delete, like everything else: the row is
-- stamped and the read policies hide it from every list, calendar and
-- availability window. The Log keeps the record.
alter table public.projects add column deleted_at timestamptz;

alter policy projects_pm_all on public.projects
  using (public.is_pm() and deleted_at is null)
  with check (public.is_pm());

alter policy projects_read on public.projects
  using (auth.role() = 'authenticated' and deleted_at is null);

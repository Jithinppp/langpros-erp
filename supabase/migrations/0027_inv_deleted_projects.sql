-- INV's read policy predates soft deletes and never learned to hide them,
-- so soft-deleted projects showed on the INV calendar (and only there — the
-- PM and shared pages already filtered them out).
alter policy projects_inv_read on public.projects
  using (public.is_inv() and deleted_at is null);

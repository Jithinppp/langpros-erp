-- Per-role feature switches controlled from the admin area. Missing rows mean
-- enabled, so existing roles keep every feature until an admin turns one off.
create table if not exists public.role_features (
  id uuid primary key default gen_random_uuid(),
  role public.role not null,
  feature text not null,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (role, feature)
);

create index if not exists role_features_role_idx on public.role_features(role);

alter table public.role_features enable row level security;

drop policy if exists role_features_read on public.role_features;
create policy role_features_read on public.role_features
  for select using (auth.role() = 'authenticated');
drop policy if exists role_features_admin_all on public.role_features;
create policy role_features_admin_all on public.role_features
  for all using (public.is_admin()) with check (public.is_admin());

drop trigger if exists trg_role_features_updated on public.role_features;
create trigger trg_role_features_updated before update on public.role_features
  for each row execute function public.set_updated_at();
drop trigger if exists trg_log_role_features on public.role_features;
create trigger trg_log_role_features after insert or update or delete on public.role_features
  for each row execute function public.log();

-- 0036: Allow categories to be ordered explicitly (expensive/primary first)
-- instead of purely alphabetically.

alter table public.categories
  add column if not exists sort_order integer not null default 0;

create index if not exists categories_sort_idx
  on public.categories (sort_order, name);
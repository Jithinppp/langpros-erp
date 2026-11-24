-- 0013 shipped checkouts_one_target inverted: it counts NULL targets and
-- demands exactly one, so a row with exactly one target set (the only shape
-- every scan function writes) scores 2 and is rejected — no checkout, count
-- or case scan could ever be inserted. Count the set target instead:
-- asset XOR unit XOR model, exactly as the functions insert.
alter table public.checkouts
  drop constraint if exists checkouts_one_target;

alter table public.checkouts
  add constraint checkouts_one_target check (
    (asset_id is not null)::int
    + (unit_id is not null)::int
    + (model_id is not null)::int = 1
  );

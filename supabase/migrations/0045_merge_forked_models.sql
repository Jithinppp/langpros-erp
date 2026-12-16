-- 0045: merge the model copies the asset import forked into a parent category.
--
-- The importer keyed models by (category, name), so a sheet imported under
-- "Interpretation" created a second copy of every model already filed under
-- one of its subcategories (Floor Stand, IR Radiator, CCU, ...). The imported
-- assets landed on the parent-filed copies, so filtering by the subcategory
-- showed nothing. Keep the deeper record (the specific category and the specs
-- on it), move every reference onto it, then drop the copy.
--
-- Only ancestor/descendant pairs merge; the same name in two unrelated
-- branches stays as it is. Runs shallowest pair first so a three-level chain
-- collapses to its deepest model. Idempotent: a second run finds no pairs.

do $$
declare
  pair record;
begin
  for pair in
    with recursive tree as (
      select id, parent_id, array[id] as ancestors, 1 as depth
      from public.categories
      where parent_id is null
      union all
      select c.id, c.parent_id, t.ancestors || c.id, t.depth + 1
      from public.categories c
      join tree t on c.parent_id = t.id
    )
    select drop_model.id as drop_id, keep_model.id as keep_id
    from public.models drop_model
    join tree drop_tree on drop_tree.id = drop_model.category_id
    join public.models keep_model
      on lower(btrim(keep_model.name)) = lower(btrim(drop_model.name))
     and keep_model.id <> drop_model.id
    join tree keep_tree on keep_tree.id = keep_model.category_id
    where drop_tree.id = any(keep_tree.ancestors)
      and drop_tree.depth < keep_tree.depth
    order by drop_tree.depth
  loop
    update public.assets set model_id = pair.keep_id where model_id = pair.drop_id;
    update public.project_items set model_id = pair.keep_id where model_id = pair.drop_id;
    update public.checkouts set model_id = pair.keep_id where model_id = pair.drop_id;
    update public.subrent_inventory set model_id = pair.keep_id where model_id = pair.drop_id;
    update public.numbered_units set model_id = pair.keep_id where model_id = pair.drop_id;

    begin
      delete from public.models where id = pair.drop_id;
    exception when foreign_key_violation then
      raise notice 'model % still referenced, left in place', pair.drop_id;
    end;
  end loop;
end $$;

-- 0047: purchases link to the managed suppliers table, the same way assets
-- do. Any vendor names already typed on a purchase become suppliers first.

alter table public.purchases
  add column supplier_id uuid references public.suppliers(id) on delete set null;

insert into public.suppliers (name)
select distinct trim(p.vendor)
  from public.purchases p
 where p.vendor is not null
   and trim(p.vendor) <> ''
   and not exists (
     select 1 from public.suppliers s where s.name = trim(p.vendor)
   );

update public.purchases p
   set supplier_id = s.id
  from public.suppliers s
 where p.supplier_id is null
   and p.vendor is not null
   and trim(p.vendor) = s.name;

alter table public.purchases drop column vendor;

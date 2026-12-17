-- 0048: Assets link to the shared purchases table, like numbered units.
-- Existing per-asset supplier / invoice / date become one purchase per
-- distinct supplier + invoice + date; purchase_cost stays on the asset
-- because it is the cost of that item, not the invoice total.

alter table public.assets
  add column purchase_id uuid references public.purchases(id) on delete set null;
create index assets_purchase_id_idx on public.assets(purchase_id);

with created as (
  insert into public.purchases (supplier_id, invoice_no, purchase_date, total_cost)
  select
    supplier_id,
    invoice_no,
    purchase_date,
    case
      when bool_or(purchase_cost is not null) then sum(purchase_cost)
      else null
    end
  from public.assets
  group by supplier_id, invoice_no, purchase_date
  having supplier_id is not null
      or invoice_no is not null
      or purchase_date is not null
  returning id, supplier_id, invoice_no, purchase_date
)
update public.assets a
   set purchase_id = p.id
  from created p
 where a.purchase_id is null
   and a.supplier_id is not distinct from p.supplier_id
   and a.invoice_no is not distinct from p.invoice_no
   and a.purchase_date is not distinct from p.purchase_date;

alter table public.assets
  drop column supplier_id,
  drop column invoice_no,
  drop column purchase_date;

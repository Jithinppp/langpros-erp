-- Sub-rented gear lines can name the supplier they came from, tying rented-in
-- stock to the managed suppliers list.
alter table public.project_items
  add column supplier_id uuid references public.suppliers(id) on delete set null;

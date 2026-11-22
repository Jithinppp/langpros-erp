-- Client contacts become a structured list: name + phone pairs, as many as
-- needed. Old single contact / phone / phones values carry over as the first
-- entry.
alter table public.clients add column contacts jsonb not null default '[]'::jsonb;

update public.clients
   set contacts = jsonb_build_array(
     jsonb_build_object(
       'name', contact,
       'phone', coalesce(phone, nullif(split_part(coalesce(phones, ''), E'\n', 1), ''))
     )
   )
 where contact is not null
    or phones is not null
    or phone is not null;

alter table public.clients
  drop column contact,
  drop column phone,
  drop column phones;

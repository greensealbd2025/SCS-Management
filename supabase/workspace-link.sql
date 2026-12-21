-- =====================================================================
--  v102: SCS Workspace ⇄ SCS Submit Workorder — ডকুমেন্ট / PDF / ফোল্ডার এক অ্যাপ থেকে আরেক অ্যাপে সরানোর অনুমতি
--  (দুই অ্যাপেই যার অ্যাক্সেস আছে সে-ই সরাতে পারে) — বারবার Run করলেও সমস্যা নেই
-- =====================================================================
insert into public.gas_links (from_app, to_app, can_write, note) values
  ('workspace',        'submit-workorder', true, 'Move documents / PDFs / folders from Workspace to Submit Workorder'),
  ('submit-workorder', 'workspace',        true, 'Move documents / PDFs / folders from Submit Workorder to Workspace')
on conflict (from_app, to_app) do update set can_write = excluded.can_write, note = excluded.note;

create or replace function public.scs_schema_version() returns int
language sql immutable as $$ select 47; $$;

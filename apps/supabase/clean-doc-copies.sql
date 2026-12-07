-- v41 (ঐচ্ছিক): Quotation / Workspace এর পুরনো সেভগুলোতে Activity Log এ ডকুমেন্টের যে পুরো কপি জমে আছে, সেটা সরানো।
-- ফলে ব্যাকআপ ফাইল ছোট হয়।
--
-- কী থাকে: সব ডকুমেন্ট, সব লগ এন্ট্রি (কে, কখন, কোন ডকুমেন্ট), আর মুছে ফেলা ডকুমেন্ট ফেরানোর কপি।
-- কী চলে যায়: পুরনো "Add / Edit" এন্ট্রির ভেতরের ডকুমেন্ট কপি — ওই পুরনো এন্ট্রি থেকে আগের লেখা আর Undo করা যাবে না।
-- (Add এন্ট্রিতে "আগের" আর Delete এন্ট্রিতে "পরের" ঘর JSON null থাকে; সেগুলো হাত না দিয়ে রাখা হয়।)
-- এই কাজ ফেরানো যায় না। চাইলে আগে একটা ব্যাকআপ নামিয়ে রাখুন। Supabase → SQL Editor এ একবার Run করুন।

update public.audit_log
   set old_data = case when jsonb_typeof(old_data) = 'object' then old_data - '__row' else old_data end,
       new_data = case when jsonb_typeof(new_data) = 'object' then new_data - '__row' else new_data end
 where app_key in ('quotation', 'workspace')
   and table_name = 'sheet:Q_Data'
   and action in ('Add', 'Edit')
   and (old_data ? '__row' or new_data ? '__row');

-- তালিকার শিটে খোঁজার লম্বা লেখা (Body, ১৯ নম্বর ঘর) এর পুরনো কপি
update public.audit_log
   set old_data = case when jsonb_typeof(old_data -> '__row' -> 18) = 'string' then jsonb_set(old_data, '{__row,18}', '""'::jsonb) else old_data end,
       new_data = case when jsonb_typeof(new_data -> '__row' -> 18) = 'string' then jsonb_set(new_data, '{__row,18}', '""'::jsonb) else new_data end
 where app_key in ('quotation', 'workspace')
   and table_name = 'sheet:Q_Index'
   and action in ('Add', 'Edit')
   and (jsonb_typeof(old_data -> '__row' -> 18) = 'string' or jsonb_typeof(new_data -> '__row' -> 18) = 'string');

select pg_size_pretty(coalesce(sum(pg_column_size(old_data)) + sum(pg_column_size(new_data)), 0)) as quotation_workspace_log_data
  from public.audit_log
 where app_key in ('quotation', 'workspace');
